import { NextResponse } from "next/server";
import { createQuestSchema, isCampusEmailDomain } from "@sidequest/shared";
import { DEMO_USER_COOKIE, type DemoUser } from "@/lib/demo-auth";
import { signDemoUserCookie, verifyDemoUserCookie } from "@/lib/demo-session";
import { getDemoAccountById } from "@/lib/demo-store";
import { createDemoQuest } from "@/lib/demo-quests-store";
import { addQuestLaunchNotification } from "@/lib/demo-notifications";
import { enforceRateLimit } from "@/lib/rate-limit";

function getDemoUserFromRequest(request: Request): DemoUser | null {
  const cookieHeader = request.headers.get("cookie") || "";
  const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${DEMO_USER_COOKIE}=([^;]+)`));
  const parsed = verifyDemoUserCookie(match ? decodeURIComponent(match[1]!) : null);
  if (!parsed) return null;
  return getDemoAccountById(parsed.id) ?? parsed;
}

export async function POST(request: Request) {
  const user = getDemoUserFromRequest(request);
  if (!user) {
    return NextResponse.json(
      { error: "Please sign in first to publish a SideQuest." },
      { status: 401 },
    );
  }
  if (user.approvalStatus === "pending") {
    return NextResponse.json(
      { error: "Your account is awaiting admin approval before posting quests." },
      { status: 403 },
    );
  }

  const limited = enforceRateLimit(request, "quests-post", 15, 5 * 60 * 1000, user.id);
  if (limited) return limited;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = createQuestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Please check your quest details." },
      { status: 400 },
    );
  }

  if (parsed.data.is_campus_only && !isCampusEmailDomain(user.email)) {
    return NextResponse.json(
      {
        error:
          "Only verified school/education (.edu / .edu.ph) accounts can post Campus Verified Only quests.",
      },
      { status: 403 },
    );
  }

  const result = createDemoQuest(user, parsed.data);
  if (result.error || !result.quest) {
    return NextResponse.json({ error: result.error ?? "Failed to create quest." }, { status: 400 });
  }

  addQuestLaunchNotification(user.id, result.quest.id, result.quest.title);

  const res = NextResponse.json({ quest: result.quest }, { status: 201 });
  res.cookies.set(DEMO_USER_COOKIE, signDemoUserCookie(result.user), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 604800,
  });
  return res;
}
