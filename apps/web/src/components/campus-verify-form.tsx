"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { campusVerificationSchema, isCampusEmailDomain } from "@sidequest/shared";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function CampusVerifyForm({ alreadyVerified }: { alreadyVerified: boolean }) {
  const router = useRouter();
  const [step, setStep] = React.useState<"request" | "confirm">("request");
  const [schoolEmail, setSchoolEmail] = React.useState("");
  const [campusName, setCampusName] = React.useState("");
  const [otpCode, setOtpCode] = React.useState("");
  const [message, setMessage] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  if (alreadyVerified) {
    return (
      <p className="rounded-xl bg-accent p-3 text-sm font-medium text-accent-foreground">
        🎓 Your Campus Verified badge is active! You can access campus-only quests.
      </p>
    );
  }

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);

    const parsed = campusVerificationSchema.safeParse({
      school_email: schoolEmail,
      campus_name: campusName,
    });
    if (!parsed.success) {
      setMessage(parsed.error.issues[0]?.message ?? "Check your campus details.");
      return;
    }
    if (!isCampusEmailDomain(parsed.data.school_email)) {
      setMessage("Please enter a valid .edu / .edu.ph / academic email domain.");
      return;
    }

    const supabase = createClient();
    if (!supabase) {
      setMessage("Connect Supabase keys to send a Campus OTP verification email.");
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("send-campus-otp", {
        body: {
          school_email: parsed.data.school_email,
          campus_name: parsed.data.campus_name,
        },
      });
      if (error) {
        setMessage(error.message);
        return;
      }
      const res = data as { sent?: boolean; message?: string } | null;
      setMessage(
        res?.message ?? "Verification code created! Check your .edu inbox and enter the 6-digit code.",
      );
      setStep("confirm");
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    const supabase = createClient();
    if (!supabase) return;

    setLoading(true);
    try {
      const { error } = await supabase.rpc("confirm_campus_otp", {
        p_school_email: schoolEmail,
        p_code: otpCode.trim(),
      });
      if (error) {
        setMessage(error.message);
        return;
      }
      setMessage("🎓 Campus Verified badge unlocked!");
      router.refresh();
    } finally {
      setLoading(false);
    }
  };

  return step === "request" ? (
    <form onSubmit={handleRequestOtp} className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <label htmlFor="school-email" className="text-sm font-semibold">
          School Email (.edu / .edu.ph)
        </label>
        <Input
          id="school-email"
          type="email"
          autoComplete="email"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          value={schoolEmail}
          onChange={(e) => setSchoolEmail(e.target.value)}
          placeholder="you@university.edu.ph"
          required
        />
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="campus-name" className="text-sm font-semibold">
          School / Campus Name
        </label>
        <Input
          id="campus-name"
          value={campusName}
          onChange={(e) => setCampusName(e.target.value)}
          placeholder="e.g., NCST / UP Diliman"
          required
        />
      </div>
      {message ? (
        <p role="status" aria-live="polite" className="rounded-lg bg-muted p-2.5 text-xs">
          {message}
        </p>
      ) : null}
      <Button type="submit" size="sm" disabled={loading}>
        {loading ? "Sending Code..." : "Send 6-Digit Verification Code"}
      </Button>
    </form>
  ) : (
    <form onSubmit={handleConfirmOtp} className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <label htmlFor="campus-otp" className="text-sm font-semibold">
          6-Digit Code sent to {schoolEmail}
        </label>
        <Input
          id="campus-otp"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="\d{6}"
          maxLength={6}
          value={otpCode}
          onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
          placeholder="123456"
          required
        />
      </div>
      {message ? (
        <p role="status" aria-live="polite" className="rounded-lg bg-muted p-2.5 text-xs">
          {message}
        </p>
      ) : null}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={loading}>
          {loading ? "Verifying..." : "Confirm Code"}
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={() => setStep("request")}>
          Change Email
        </Button>
      </div>
    </form>
  );
}
