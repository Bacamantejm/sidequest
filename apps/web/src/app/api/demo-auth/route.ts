import { NextResponse } from "next/server";
import { DEMO_USER_COOKIE, type DemoUser } from "@/lib/demo-auth";
import {
  authenticateDemoAccount,
  authenticateDemoOAuth,
  registerDemoAccount,
  updateDemoAccount,
} from "@/lib/demo-store";
import { verifyDemoUserCookie, signDemoUserCookie } from "@/lib/demo-session";
import { checkRateLimit } from "@/lib/rate-limit";

const OAUTH_PROVIDERS = new Set(["google", "facebook", "discord", "apple"]);

function isValidEmail(val: unknown): val is string {
  return typeof val === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim());
}

function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "unknown";
  return request.headers.get("x-real-ip") || "local";
}

function attachSessionCookie(res: NextResponse, user: DemoUser): NextResponse {
  res.cookies.set(DEMO_USER_COOKIE, signDemoUserCookie(user), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 604800,
  });
  return res;
}

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const action = body?.action;

  if (action === "signout") {
    const res = NextResponse.json({ ok: true });
    res.cookies.set(DEMO_USER_COOKIE, "", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 0,
    });
    return res;
  }

  if (process.env.NEXT_PUBLIC_DEMO_AUTH !== "true") {
    return NextResponse.json(
      { error: "Demo authentication is disabled in this environment." },
      { status: 403 },
    );
  }

  const ip = getClientIp(request);

  if (action === "signup") {
    const rl = checkRateLimit(`signup:${ip}`, 10, 5 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many sign-up attempts. Please try again later." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } },
      );
    }

    const email = body.email;
    const password = body.password;
    const confirmPassword = body.confirmPassword;
    const displayName = body.displayName;
    const username = body.username;
    const campusName = typeof body.campusName === "string" ? body.campusName : undefined;
    const bio = typeof body.bio === "string" ? body.bio : undefined;

    if (!isValidEmail(email)) {
      return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
    }
    if (typeof displayName !== "string" || displayName.trim().length < 2) {
      return NextResponse.json(
        { error: "Full name must be at least 2 characters." },
        { status: 400 },
      );
    }
    if (typeof username !== "string" || username.trim().length < 3) {
      return NextResponse.json(
        { error: "Username must be at least 3 characters." },
        { status: 400 },
      );
    }
    if (typeof password !== "string" || password.length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters." },
        { status: 400 },
      );
    }
    if (password !== confirmPassword) {
      return NextResponse.json({ error: "Passwords do not match." }, { status: 400 });
    }

    const result = registerDemoAccount({
      email,
      password,
      displayName,
      username,
      campusName,
      bio,
    });
    if (result.error || !result.user) {
      return NextResponse.json({ error: result.error ?? "Signup failed." }, { status: 400 });
    }
    // Sign the user in right away even when pending so they can browse quests (posting stays locked until approved)
    return attachSessionCookie(
      NextResponse.json(
        {
          user: result.user,
          pendingApproval: result.pendingApproval,
        },
        { status: 201 },
      ),
      result.user,
    );
  }

  if (action === "signin") {
    const email = body.email;
    const password = body.password;
    if (!isValidEmail(email)) {
      return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
    }
    if (typeof password !== "string" || password.length === 0) {
      return NextResponse.json({ error: "Please enter your password." }, { status: 400 });
    }

    const rl = checkRateLimit(`signin:${ip}:${email.trim().toLowerCase()}`, 10, 5 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many login attempts. Please wait a few minutes and try again." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } },
      );
    }

    const result = authenticateDemoAccount({ email, password });
    if (result.error || !result.user) {
      return NextResponse.json(
        { error: result.error ?? "Invalid credentials." },
        { status: result.status ?? 401 },
      );
    }
    return attachSessionCookie(NextResponse.json({ user: result.user }), result.user);
  }

  if (action === "update_profile") {
    const cookieHeader = request.headers.get("cookie") || "";
    const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${DEMO_USER_COOKIE}=([^;]+)`));
    const current = verifyDemoUserCookie(match ? decodeURIComponent(match[1]!) : null);
    if (!current) {
      return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
    }

    const displayName = typeof body.displayName === "string" ? body.displayName : "";
    const campusName = typeof body.campusName === "string" ? body.campusName : null;
    const address = typeof body.address === "string" ? body.address : null;
    const phone = typeof body.phone === "string" ? body.phone : null;
    const bio = typeof body.bio === "string" ? body.bio : null;

    const result = updateDemoAccount({
      id: current.id,
      email: current.email,
      displayName,
      campusName,
      address,
      phone,
      bio,
    });
    if (result.error || !result.user) {
      return NextResponse.json({ error: result.error ?? "Update failed." }, { status: 400 });
    }
    return attachSessionCookie(NextResponse.json({ user: result.user }), result.user);
  }

  if (action === "oauth" && typeof body.provider === "string" && OAUTH_PROVIDERS.has(body.provider)) {
    const user = authenticateDemoOAuth(body.provider);
    return attachSessionCookie(NextResponse.json({ user }), user);
  }

  return NextResponse.json({ error: "Invalid auth action." }, { status: 400 });
}
