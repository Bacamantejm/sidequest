import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const CAMPUS_DOMAIN_SUFFIXES = [".edu", ".edu.ph", ".ac.uk", ".edu.au", ".edu.sg", ".ac.jp"];

function isCampusDomain(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  const atIndex = normalized.lastIndexOf("@");
  if (atIndex === -1) return false;
  const domain = normalized.slice(atIndex + 1);
  return Boolean(domain) && CAMPUS_DOMAIN_SUFFIXES.some((suffix) => domain.endsWith(suffix));
}

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function generateSixDigitOtp(): string {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return String((arr[0]! % 900_000) + 100_000);
}

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Missing authorization header" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user },
      error: authError,
    } = await userClient.auth.getUser();

    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = (await req.json()) as { school_email?: string; campus_name?: string };
    const schoolEmail = (body.school_email ?? "").trim().toLowerCase();
    const campusName = (body.campus_name ?? "").trim();

    if (!schoolEmail || !isCampusDomain(schoolEmail)) {
      return new Response(
        JSON.stringify({ error: "Enter a valid .edu / .edu.ph / academic email address." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    if (campusName.length < 2) {
      return new Response(JSON.stringify({ error: "Enter your school or campus name." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const otp = generateSixDigitOtp();
    const codeHash = await sha256Hex(otp);
    const expiresAt = new Date(Date.now() + 15 * 60_000).toISOString();

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const { error: insertError } = await adminClient.from("campus_verification_codes").insert({
      user_id: user.id,
      school_email: schoolEmail,
      campus_name: campusName,
      code_hash: codeHash,
      expires_at: expiresAt,
    });

    if (insertError) {
      return new Response(JSON.stringify({ error: insertError.message }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const resendApiKey = Deno.env.get("RESEND_API_KEY");
    const fromEmail = Deno.env.get("CAMPUS_OTP_FROM_EMAIL") ?? "SideQuest <onboarding@resend.dev>";

    if (!resendApiKey) {
      return new Response(
        JSON.stringify({
          sent: false,
          delivery: "email_provider_required",
          message:
            "OTP generated in database, but RESEND_API_KEY is not configured in Supabase Edge Function secrets yet.",
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const emailRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [schoolEmail],
        subject: "Your SideQuest Campus Verification Code",
        html: `<p>Hi from <strong>SideQuest</strong>!</p><p>Your 6-digit Campus Verified code for <strong>${campusName}</strong> is:</p><h2 style="letter-spacing:4px;">${otp}</h2><p>This code expires in 15 minutes.</p>`,
      }),
    });

    if (!emailRes.ok) {
      const errText = await emailRes.text();
      return new Response(
        JSON.stringify({ error: `Email delivery failed: ${errText}` }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    return new Response(
      JSON.stringify({
        sent: true,
        delivery: "email",
        message: `Verification code sent to ${schoolEmail}. Check your inbox!`,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Unexpected error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
