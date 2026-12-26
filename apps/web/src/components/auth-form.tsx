"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Sparkles,
} from "lucide-react";
import type { Provider } from "@supabase/supabase-js";
import { ECONOMY_CONFIG } from "@sidequest/shared";
import { createClient, createOAuthClient } from "@/lib/supabase/client";
import { AuthIntroOverlay } from "@/components/auth-intro-overlay";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SideQuestIcon } from "@/components/ui/sidequest-icon";
import { cn } from "@/lib/utils";

const SOCIAL_PROVIDERS: { id: Provider; label: string; icon: React.ReactNode }[] = [
  {
    id: "google",
    label: "Google",
    icon: (
      <svg className="h-[18px] w-[18px] shrink-0" viewBox="0 0 24 24" aria-hidden="true">
        <path
          fill="#4285F4"
          d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
        />
        <path
          fill="#34A853"
          d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
        />
        <path
          fill="#FBBC05"
          d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
        />
        <path
          fill="#EA4335"
          d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
        />
      </svg>
    ),
  },
  {
    id: "facebook",
    label: "Facebook",
    icon: (
      <svg className="h-[18px] w-[18px] shrink-0" viewBox="0 0 24 24" aria-hidden="true">
        <path
          fill="#1877F2"
          d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047V9.41c0-3.025 1.792-4.697 4.533-4.697 1.312 0 2.686.236 2.686.236v2.97h-1.513c-1.491 0-1.956.93-1.956 1.886v2.268h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073Z"
        />
      </svg>
    ),
  },
  {
    id: "discord",
    label: "Discord",
    icon: (
      <svg className="h-[18px] w-[18px] shrink-0" viewBox="0 0 24 24" aria-hidden="true">
        <path
          fill="#5865F2"
          d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028ZM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418Zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418Z"
        />
      </svg>
    ),
  },
  {
    id: "apple",
    label: "Apple",
    icon: (
      <svg className="h-[18px] w-[18px] shrink-0" viewBox="0 0 24 24" aria-hidden="true">
        <path
          fill="currentColor"
          d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43Zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45Z"
        />
      </svg>
    ),
  },
];

function safeNextPath(next?: string): string {
  if (
    !next ||
    !next.startsWith("/") ||
    next.startsWith("//") ||
    next.startsWith("/\\") ||
    next.startsWith("/auth")
  ) {
    return "/";
  }
  return next;
}

export function AuthForm({
  next,
  notice,
  initialMode = "signin",
}: {
  next?: string;
  notice?: string;
  initialMode?: "signin" | "signup";
} = {}) {
  const router = useRouter();
  const redirectPath = safeNextPath(next);
  const [mode, setMode] = React.useState<"signin" | "signup">(initialMode);
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [displayName, setDisplayName] = React.useState("");
  const [username, setUsername] = React.useState("");
  const [campusName, setCampusName] = React.useState("");
  const [bio, setBio] = React.useState("");
  const [showOptional, setShowOptional] = React.useState(false);
  const [showPassword, setShowPassword] = React.useState(false);
  const [otpStep, setOtpStep] = React.useState(false);
  const [otpCode, setOtpCode] = React.useState("");
  const [status, setStatus] = React.useState<{ text: string; isError: boolean } | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [introStage, setIntroStage] = React.useState<"playing" | "revealing" | "done">("playing");

  const handleIntroSplit = React.useCallback(() => {
    setIntroStage((prev) => (prev === "playing" ? "revealing" : prev));
  }, []);

  const handleIntroDone = React.useCallback(() => {
    setIntroStage("done");
  }, []);

  const revealActive = introStage !== "playing";

  const passwordsMatch =
    mode === "signup" && confirmPassword.length > 0 && password === confirmPassword;

  const switchMode = (nextMode: "signin" | "signup") => {
    setMode(nextMode);
    setOtpStep(false);
    setShowOptional(false);
    setStatus(null);
  };

  const callLocalDemoAuth = async (payload: Record<string, unknown>) => {
    const res = await fetch("/api/demo-auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as {
      error?: string;
      user?: unknown;
      pendingApproval?: boolean;
      message?: string;
    };
    if (!res.ok) {
      setStatus({ text: data.error || "Sign-in failed. Please try again.", isError: true });
      return false;
    }
    if (data.pendingApproval && !data.user) {
      setStatus({
        text:
          data.message ||
          "Account created. Waiting for admin approval before you can sign in.",
        isError: false,
      });
      setMode("signin");
      setPassword("");
      setConfirmPassword("");
      return true;
    }
    try {
      window.sessionStorage.setItem("sq_admin_tab_active", "1");
    } catch {
      // ignore storage access issues
    }
    router.push(redirectPath);
    router.refresh();
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus(null);

    if (mode === "signup" && password !== confirmPassword) {
      setStatus({ text: "Passwords do not match.", isError: true });
      return;
    }

    const supabase = createClient();
    if (!supabase) {
      setLoading(true);
      try {
        if (mode === "signin") {
          await callLocalDemoAuth({ action: "signin", email, password });
        } else {
          await callLocalDemoAuth({
            action: "signup",
            email,
            password,
            confirmPassword,
            displayName,
            username,
            campusName,
            bio,
          });
        }
      } finally {
        setLoading(false);
      }
      return;
    }

    setLoading(true);
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) {
          setStatus({ text: error.message, isError: true });
        } else {
          try {
            window.sessionStorage.setItem("sq_admin_tab_active", "1");
          } catch {
            // ignore storage access issues
          }
          router.push(redirectPath);
          router.refresh();
        }
      } else {
        const { data: signUpData, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              display_name: displayName || email.split("@")[0],
              username: username || email.split("@")[0],
              campus_name: campusName || null,
              bio: bio || null,
              approval_status: "pending",
            },
          },
        });
        if (error) {
          setStatus({ text: error.message, isError: true });
        } else if (
          Array.isArray(signUpData?.user?.identities) &&
          signUpData.user.identities.length === 0
        ) {
          setMode("signin");
          setStatus({
            text: "An account with this email is already registered. Sign in instead.",
            isError: true,
          });
        } else {
          if (signUpData?.user?.id) {
            await fetch("/api/auth/register-pending", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                userId: signUpData.user.id,
                email,
                displayName: displayName || email.split("@")[0],
                username: username || email.split("@")[0],
              }),
            }).catch(() => {});
          }
          if (signUpData?.session) {
            try {
              window.sessionStorage.setItem("sq_admin_tab_active", "1");
            } catch {
              // ignore
            }
            router.push(redirectPath);
            router.refresh();
          } else {
            setOtpStep(true);
            setOtpCode("");
            setStatus({
              text: `We sent a 6-digit code to ${email}. Enter it below to finish creating your account.`,
              isError: false,
            });
          }
        }
      }
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus(null);
    const supabase = createClient();
    if (!supabase) return;
    const token = otpCode.trim();
    if (token.length < 6) {
      setStatus({ text: "Enter the 6-digit code sent to your email.", isError: true });
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.auth.verifyOtp({
        email,
        token,
        type: "signup",
      });
      if (error) {
        setStatus({ text: error.message, isError: true });
        return;
      }
      try {
        window.sessionStorage.setItem("sq_admin_tab_active", "1");
      } catch {
        // ignore
      }
      router.push(redirectPath);
      router.refresh();
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    setStatus(null);
    const supabase = createClient();
    if (!supabase) return;
    setLoading(true);
    try {
      const { error } = await supabase.auth.resend({ type: "signup", email });
      if (error) {
        setStatus({ text: error.message, isError: true });
      } else {
        setStatus({ text: `New code sent to ${email}.`, isError: false });
      }
    } finally {
      setLoading(false);
    }
  };

  const handleOAuthLogin = async (provider: Provider) => {
    setStatus(null);
    const supabase = createOAuthClient();
    if (!supabase) {
      const label = provider.charAt(0).toUpperCase() + provider.slice(1);
      setStatus({
        text: `${label} sign-in is not available right now. Please use email and password instead.`,
        isError: true,
      });
      return;
    }
    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo:
            redirectPath === "/"
              ? `${window.location.origin}/auth/callback`
              : `${window.location.origin}/auth/callback?next=${encodeURIComponent(redirectPath)}`,
          skipBrowserRedirect: true,
        },
      });
      if (error || !data?.url) {
        setStatus({
          text: error?.message || "Could not start sign-in. Please try again.",
          isError: true,
        });
        return;
      }

      try {
        const probe = await fetch(data.url, { method: "GET", redirect: "manual" });
        if (probe.status >= 400) {
          const errJson = (await probe.json().catch(() => null)) as { msg?: string } | null;
          setStatus({
            text: errJson?.msg?.includes("not enabled")
              ? `${provider.charAt(0).toUpperCase() + provider.slice(1)} sign-in is not enabled yet. Please use email and password.`
              : errJson?.msg || `Unable to sign in with ${provider}.`,
            isError: true,
          });
          return;
        }
      } catch {
        // Proceed with browser redirect
      }

      window.location.assign(data.url);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-30 grid grid-cols-1 overflow-y-auto bg-background lg:grid-cols-2">
      {introStage !== "done" ? (
        <AuthIntroOverlay onSplitStart={handleIntroSplit} onComplete={handleIntroDone} />
      ) : null}

      {/* Left Pane: Soft, Airy Auth Column */}
      <div className="flex min-h-dvh flex-col justify-between px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1.5rem,env(safe-area-inset-top))] sm:px-10 sm:py-9 lg:px-14 lg:py-10">
        {/* Minimal Top Header */}
        <div
          className={cn("flex items-center justify-between", revealActive ? "sq-auth-rise" : "opacity-0")}
          style={{ "--sq-delay": "80ms" } as React.CSSProperties}
        >
          <Link
            href="/"
            className="group inline-flex items-center gap-2.5 rounded-xl font-display text-base font-bold tracking-tight text-foreground"
          >
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full transition-transform duration-200 group-hover:scale-105">
              <SideQuestIcon className="h-8 w-8" aria-hidden="true" />
            </span>
            <span>SideQuest</span>
          </Link>
          <ThemeToggle />
        </div>

        {/* Centered Form */}
        <div
          key={otpStep ? "otp" : mode}
          className={cn(
            "mx-auto my-8 flex w-full max-w-[380px] flex-col gap-6",
            revealActive ? "sq-auth-rise" : "opacity-0",
          )}
          style={{ "--sq-delay": introStage === "done" ? "0ms" : "180ms" } as React.CSSProperties}
        >
          <div className="flex flex-col gap-1.5">
            <h1 className="font-display text-[28px] font-bold leading-tight tracking-tight text-foreground">
              {otpStep
                ? "Check your email"
                : mode === "signin"
                  ? "Welcome back"
                  : "Create your account"}
            </h1>
            {otpStep ? (
              <p className="text-sm text-muted-foreground">
                Enter the 6-digit code sent to{" "}
                <span className="font-medium text-foreground">{email}</span>.
              </p>
            ) : (
              <p className="text-sm text-muted-foreground">
                {mode === "signin" ? (
                  <>
                    New to SideQuest?{" "}
                    <button
                      type="button"
                      onClick={() => switchMode("signup")}
                      className="font-semibold text-foreground underline decoration-border underline-offset-4 transition-colors hover:text-primary hover:decoration-primary"
                    >
                      Create an account
                    </button>
                  </>
                ) : (
                  <>
                    Already have an account?{" "}
                    <button
                      type="button"
                      onClick={() => switchMode("signin")}
                      className="font-semibold text-foreground underline decoration-border underline-offset-4 transition-colors hover:text-primary hover:decoration-primary"
                    >
                      Sign in
                    </button>
                  </>
                )}
              </p>
            )}
          </div>

          {notice ? (
            <div
              role="status"
              className="rounded-xl border border-primary/20 bg-primary/10 px-3.5 py-2.5 text-xs font-medium text-primary"
            >
              {notice}
            </div>
          ) : null}

          {otpStep ? (
            <form onSubmit={handleVerifyOtp} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="auth-otp" className="text-xs font-medium text-muted-foreground">
                  Verification code
                </label>
                <Input
                  id="auth-otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={8}
                  placeholder="123456"
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\s+/g, ""))}
                  className="border-border/75 bg-card/70 text-center font-mono text-xl font-semibold tracking-[0.35em]"
                  required
                />
              </div>

              {status ? (
                <p
                  role="alert"
                  className={cn(
                    "rounded-xl border px-3.5 py-2.5 text-xs font-medium",
                    status.isError
                      ? "border-destructive/25 bg-destructive/10 text-destructive"
                      : "border-success/25 bg-success/10 text-success",
                  )}
                >
                  {status.text}
                </p>
              ) : null}

              <Button type="submit" disabled={loading} className="w-full">
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Verifying</span>
                  </>
                ) : (
                  "Verify & Continue"
                )}
              </Button>

              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={handleResendOtp}
                  disabled={loading}
                  className="font-semibold text-primary hover:underline"
                >
                  Resend code
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOtpStep(false);
                    setStatus(null);
                  }}
                  className="text-muted-foreground hover:text-foreground"
                >
                  Back to sign up
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              {mode === "signup" ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="auth-name"
                      className="text-xs font-medium text-muted-foreground"
                    >
                      Full Name
                    </label>
                    <Input
                      id="auth-name"
                      name="display_name"
                      autoComplete="name"
                      placeholder="Mikaela Tan"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="border-border/75 bg-card/70 focus-visible:bg-card"
                      required
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="auth-username"
                      className="text-xs font-medium text-muted-foreground"
                    >
                      Username
                    </label>
                    <Input
                      id="auth-username"
                      name="username"
                      autoComplete="username"
                      autoCapitalize="none"
                      spellCheck={false}
                      placeholder="mika_draws"
                      value={username}
                      onChange={(e) =>
                        setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))
                      }
                      minLength={3}
                      maxLength={24}
                      className="border-border/75 bg-card/70 focus-visible:bg-card"
                      required
                    />
                  </div>
                </div>
              ) : null}

              <div className="flex flex-col gap-1.5">
                <label htmlFor="auth-email" className="text-xs font-medium text-muted-foreground">
                  Email
                </label>
                <div className="group relative flex items-center">
                  <Mail
                    className="pointer-events-none absolute left-3.5 h-4 w-4 text-muted-foreground/60 transition-colors duration-150 group-focus-within:text-primary"
                    aria-hidden="true"
                  />
                  <Input
                    id="auth-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    placeholder="you@campus.edu"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="border-border/75 bg-card/70 pl-10 focus-visible:bg-card"
                    required
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="auth-password"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Password
                </label>
                <div className="group relative flex items-center">
                  <Lock
                    className="pointer-events-none absolute left-3.5 h-4 w-4 text-muted-foreground/60 transition-colors duration-150 group-focus-within:text-primary"
                    aria-hidden="true"
                  />
                  <Input
                    id="auth-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete={mode === "signin" ? "current-password" : "new-password"}
                    minLength={8}
                    placeholder={mode === "signin" ? "Enter password" : "At least 8 characters"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="border-border/75 bg-card/70 pl-10 pr-11 focus-visible:bg-card"
                    required
                  />
                  <button
                    type="button"
                    aria-pressed={showPassword}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-2 inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {mode === "signup" ? (
                <>
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="auth-confirm-password"
                      className="text-xs font-medium text-muted-foreground"
                    >
                      Confirm Password
                    </label>
                    <div className="group relative flex items-center">
                      <Lock
                        className="pointer-events-none absolute left-3.5 h-4 w-4 text-muted-foreground/60 transition-colors duration-150 group-focus-within:text-primary"
                        aria-hidden="true"
                      />
                      <Input
                        id="auth-confirm-password"
                        name="confirm_password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        minLength={8}
                        placeholder="Re-enter password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        className="border-border/75 bg-card/70 pl-10 pr-10 focus-visible:bg-card"
                        required
                      />
                      {passwordsMatch ? (
                        <Check
                          className="pointer-events-none absolute right-3.5 h-4 w-4 text-success"
                          aria-label="Passwords match"
                        />
                      ) : null}
                    </div>
                  </div>

                  {/* Progressive Optional Profile Fields */}
                  <div>
                    <button
                      type="button"
                      onClick={() => setShowOptional((v) => !v)}
                      aria-expanded={showOptional}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
                    >
                      <ChevronDown
                        className={cn(
                          "h-3.5 w-3.5 transition-transform duration-150",
                          showOptional && "rotate-180",
                        )}
                        aria-hidden="true"
                      />
                      <span>Add campus &amp; skills (optional)</span>
                    </button>

                    {showOptional ? (
                      <div className="sq-drawer-in mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div className="flex flex-col gap-1.5">
                          <label
                            htmlFor="auth-campus"
                            className="text-xs font-medium text-muted-foreground"
                          >
                            Campus
                          </label>
                          <Input
                            id="auth-campus"
                            name="campus_name"
                            placeholder="School or area"
                            value={campusName}
                            onChange={(e) => setCampusName(e.target.value)}
                            className="border-border/75 bg-card/70 focus-visible:bg-card"
                          />
                        </div>
                        <div className="flex flex-col gap-1.5">
                          <label
                            htmlFor="auth-bio"
                            className="text-xs font-medium text-muted-foreground"
                          >
                            Skills
                          </label>
                          <Input
                            id="auth-bio"
                            name="bio"
                            placeholder="Design, tutoring, duos"
                            value={bio}
                            onChange={(e) => setBio(e.target.value)}
                            maxLength={200}
                            className="border-border/75 bg-card/70 focus-visible:bg-card"
                          />
                        </div>
                      </div>
                    ) : null}
                  </div>
                </>
              ) : null}

              {status ? (
                <p
                  role="status"
                  aria-live="polite"
                  className={cn(
                    "rounded-xl border p-3 text-xs font-medium",
                    status.isError
                      ? "border-destructive/30 bg-destructive/10 text-destructive"
                      : "border-accent-foreground/20 bg-accent text-accent-foreground",
                  )}
                >
                  {status.text}
                </p>
              ) : null}

              <Button type="submit" disabled={loading} className="mt-1 w-full">
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>{mode === "signin" ? "Signing in" : "Creating account"}</span>
                  </>
                ) : mode === "signin" ? (
                  "Sign In"
                ) : (
                  "Create Account"
                )}
              </Button>
            </form>
          )}

          {!otpStep ? (
            <>
              <div className="relative flex items-center justify-center">
                <span className="w-full border-t border-border/60" />
                <span className="shrink-0 bg-background px-3 text-[11px] font-medium text-muted-foreground">
                  or continue with
                </span>
                <span className="w-full border-t border-border/60" />
              </div>

              <div className="grid grid-cols-4 gap-2.5">
                {SOCIAL_PROVIDERS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    disabled={loading}
                    onClick={() => handleOAuthLogin(p.id)}
                    aria-label={`Continue with ${p.label}`}
                    title={`Continue with ${p.label}`}
                    className="inline-flex h-11 items-center justify-center rounded-xl border border-border/75 bg-card/70 text-foreground transition-[background-color,border-color,box-shadow,transform] duration-150 hover:border-border hover:bg-card hover:shadow-soft active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50"
                  >
                    {p.icon}
                  </button>
                ))}
              </div>
            </>
          ) : null}
        </div>

        {/* Quiet Back Link */}
        <div
          className={cn(
            "flex items-center justify-center lg:justify-start",
            revealActive ? "sq-auth-rise" : "opacity-0",
          )}
          style={{ "--sq-delay": "300ms" } as React.CSSProperties}
        >
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Quest Board</span>
          </Link>
        </div>
      </div>

      {/* Right Pane: Soft, Theme-Adaptive SideQuest Gallery Panel (Desktop) */}
      <div className="hidden p-4 lg:flex lg:p-5">
        <div
          className={cn(
            "relative flex h-full min-h-[600px] w-full flex-col justify-between overflow-hidden rounded-[28px] border border-border/60 bg-secondary/45 p-10 ring-1 ring-inset ring-foreground/[0.05] xl:p-14",
            revealActive ? "sq-auth-panel" : "opacity-0",
          )}
          style={{
            "--sq-delay": "120ms",
            backgroundImage:
              "radial-gradient(circle at 80% 16%, hsl(var(--primary) / 0.16), transparent 52%), radial-gradient(circle at 18% 84%, hsl(var(--secondary) / 0.9), transparent 58%)",
          } as React.CSSProperties}
        >
          {/* Whisper-soft concentric compass arcs */}
          <div
            aria-hidden="true"
            style={{ "--sq-delay": "180ms" } as React.CSSProperties}
            className={cn(
              "pointer-events-none absolute left-1/2 top-1/2 h-[420px] w-[420px] rounded-full border border-foreground/[0.055]",
              revealActive ? "sq-auth-ring" : "opacity-0",
            )}
          />
          <div
            aria-hidden="true"
            style={{ "--sq-delay": "260ms" } as React.CSSProperties}
            className={cn(
              "pointer-events-none absolute left-1/2 top-1/2 h-[600px] w-[600px] rounded-full border border-foreground/[0.035]",
              revealActive ? "sq-auth-ring" : "opacity-0",
            )}
          />

          {/* Quiet top label */}
          <div
            className={cn("relative z-10", revealActive ? "sq-auth-rise" : "opacity-0")}
            style={{ "--sq-delay": "200ms" } as React.CSSProperties}
          >
            <span className="text-xs font-medium tracking-wide text-muted-foreground">
              Campus &amp; Community
            </span>
          </div>

          {/* Centerpiece: Calm, gallery-framed SideQuest studio portrait trio */}
          <div className="relative z-10 mx-auto my-auto flex w-full max-w-[390px] flex-col items-center py-6">
            <div className="grid w-full grid-cols-12 items-center gap-4">
              <div className="col-span-7 pt-8">
                <div
                  style={{ "--sq-delay": "240ms" } as React.CSSProperties}
                  className={cn(
                    "overflow-hidden rounded-full border-[5px] border-card/95 bg-accent shadow-soft ring-1 ring-inset ring-black/[0.05]",
                    revealActive ? "sq-auth-portrait" : "opacity-0",
                  )}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/hero/hero-1.jpg"
                    alt="SideQuest member"
                    className="aspect-[3/4.2] h-full w-full object-cover object-top transition-transform duration-500 ease-out hover:scale-[1.03]"
                  />
                </div>
              </div>
              <div className="col-span-5 flex flex-col gap-4">
                <div
                  style={{ "--sq-delay": "340ms" } as React.CSSProperties}
                  className={cn(
                    "overflow-hidden rounded-full border-[5px] border-card/95 bg-secondary shadow-soft ring-1 ring-inset ring-black/[0.05]",
                    revealActive ? "sq-auth-portrait" : "opacity-0",
                  )}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/hero/hero-2.jpg"
                    alt="SideQuest peer"
                    className="aspect-[3/3.8] h-full w-full object-cover object-top transition-transform duration-500 ease-out hover:scale-[1.03]"
                  />
                </div>
                <div
                  style={{ "--sq-delay": "440ms" } as React.CSSProperties}
                  className={cn(
                    "overflow-hidden rounded-full border-[5px] border-card/95 bg-card shadow-soft ring-1 ring-inset ring-black/[0.05]",
                    revealActive ? "sq-auth-portrait" : "opacity-0",
                  )}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/hero/hero-3.jpg"
                    alt="SideQuest helper"
                    className="aspect-[3/3.8] h-full w-full object-cover object-top transition-transform duration-500 ease-out hover:scale-[1.03]"
                  />
                </div>
              </div>
            </div>

            {/* Quiet frosted starter-credit pill */}
            <div
              style={{ "--sq-delay": "540ms" } as React.CSSProperties}
              className={cn(
                "-mt-4 inline-flex items-center gap-2 rounded-full border border-border/60 bg-card/85 px-4 py-2 text-xs font-medium text-foreground shadow-soft backdrop-blur-md",
                revealActive ? "sq-auth-pill" : "opacity-0",
              )}
            >
              <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>+{ECONOMY_CONFIG.SIGNUP_BONUS} starter credits when you join</span>
            </div>
          </div>

          {/* Calm bottom editorial copy */}
          <div
            className={cn("relative z-10 max-w-md", revealActive ? "sq-auth-rise" : "opacity-0")}
            style={{ "--sq-delay": "480ms" } as React.CSSProperties}
          >
            <p className="font-display text-2xl font-semibold leading-snug tracking-tight text-foreground xl:text-[28px]">
              Quick favors, study help, and skill swaps with peers you trust.
            </p>
            <p className="mt-2.5 text-xs font-medium tracking-wide text-muted-foreground">
              Campus Verified &nbsp;·&nbsp; Safe Talk Box &nbsp;·&nbsp; Treat Jar Protection
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
