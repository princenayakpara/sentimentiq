"use client";

import { useState, type FormEvent } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Mail,
  Lock,
  User,
  Eye,
  EyeOff,
  ArrowRight,
  AlertCircle,
  Loader2,
  Info,
} from "lucide-react";
import { cn } from "@/lib/utils";

type AuthMode = "signin" | "signup";

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [mode, setMode] = useState<AuthMode>("signin");
  const [pending, setPending] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const notice = searchParams.has("expired")
    ? "Your session expired. Sign in to continue."
    : "";

  function switchMode(next: AuthMode) {
    setMode(next);
    setError("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    const name = String(form.get("name") ?? "").trim();

    try {
      if (mode === "signup") {
        const registerRes = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, email, password }),
        });
        const registerJson = (await registerRes.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;

        if (!registerRes.ok) {
          setError(
            registerJson?.error?.message ??
              "Could not create account. Please check your details."
          );
          return;
        }
      }

      const result = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });
      if (!result || result.error) {
        setError(
          mode === "signup"
            ? "Account created, but automatic sign-in failed. Please sign in manually."
            : "Invalid email or password. Please check your credentials."
        );
        if (mode === "signup") setMode("signin");
        return;
      }

      router.replace("/dashboard");
      router.refresh();
    } catch {
      setError("Authentication is temporarily unavailable. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Mode Switcher */}
      <div
        role="tablist"
        aria-label="Authentication mode"
        className="grid grid-cols-2 rounded-xl border border-white/[0.08] bg-[#070B18]/80 p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === "signin"}
          onClick={() => switchMode("signin")}
          className={cn(
            "rounded-lg py-2 text-xs font-semibold transition-all",
            mode === "signin"
              ? "bg-indigo-600/25 text-white border border-indigo-500/30 shadow-sm"
              : "text-slate-400 hover:text-slate-200 border border-transparent"
          )}
        >
          Sign In
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "signup"}
          onClick={() => switchMode("signup")}
          className={cn(
            "rounded-lg py-2 text-xs font-semibold transition-all",
            mode === "signup"
              ? "bg-indigo-600/25 text-white border border-indigo-500/30 shadow-sm"
              : "text-slate-400 hover:text-slate-200 border border-transparent"
          )}
        >
          Create Account
        </button>
      </div>

      <form onSubmit={submit} className="space-y-4">
        {notice && mode === "signin" && (
          <div
            role="status"
            className="flex items-center gap-2.5 rounded-xl border border-indigo-500/25 bg-indigo-500/10 px-3.5 py-2.5 text-xs text-indigo-200"
          >
            <Info className="size-4 shrink-0 text-indigo-400" />
            <span>{notice}</span>
          </div>
        )}

        {mode === "signup" && (
          <div className="space-y-1.5">
            <label
              htmlFor="name"
              className="block text-xs font-medium text-slate-300"
            >
              Full name
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-500" />
              <input
                id="name"
                name="name"
                type="text"
                autoComplete="name"
                placeholder="Alex Johnson"
                required
                minLength={2}
                maxLength={80}
                className="h-10 w-full rounded-lg border border-white/10 bg-[#070B18]/80 pr-3 pl-9 text-sm text-white placeholder:text-slate-500 outline-none transition-all focus:border-indigo-500/60 focus:bg-[#080D1C] focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>
        )}

        <div className="space-y-1.5">
          <label
            htmlFor="email"
            className="block text-xs font-medium text-slate-300"
          >
            Email address
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-500" />
            <input
              id="email"
              name="email"
              type="email"
              autoComplete={mode === "signup" ? "email" : "username"}
              placeholder="you@company.com"
              required
              maxLength={254}
              className="h-10 w-full rounded-lg border border-white/10 bg-[#070B18]/80 pr-3 pl-9 text-sm text-white placeholder:text-slate-500 outline-none transition-all focus:border-indigo-500/60 focus:bg-[#080D1C] focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="password"
            className="block text-xs font-medium text-slate-300"
          >
            Password
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-500" />
            <input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete={
                mode === "signup" ? "new-password" : "current-password"
              }
              placeholder={
                mode === "signup"
                  ? "At least 8 characters"
                  : "Enter your password"
              }
              required
              minLength={mode === "signup" ? 8 : 1}
              maxLength={1024}
              className="h-10 w-full rounded-lg border border-white/10 bg-[#070B18]/80 pr-10 pl-9 text-sm text-white placeholder:text-slate-500 outline-none transition-all focus:border-indigo-500/60 focus:bg-[#080D1C] focus:ring-2 focus:ring-indigo-500/20"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-slate-400 transition-colors hover:text-slate-200"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? (
                <EyeOff className="size-4" />
              ) : (
                <Eye className="size-4" />
              )}
            </button>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        <Button
          type="submit"
          disabled={pending}
          className="mt-2 h-10 w-full rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25 transition-all hover:from-indigo-500 hover:to-violet-500 hover:shadow-indigo-500/30 disabled:opacity-60"
        >
          {pending ? (
            <>
              <Loader2 className="mr-2 size-4 animate-spin" />
              {mode === "signup" ? "Creating account…" : "Signing in…"}
            </>
          ) : (
            <>
              {mode === "signup"
                ? "Create account & enter"
                : "Sign in to workspace"}
              <ArrowRight className="ml-2 size-4" />
            </>
          )}
        </Button>
      </form>
    </div>
  );
}
