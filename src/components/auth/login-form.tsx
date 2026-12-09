"use client";

import { useState, type FormEvent } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const notice = searchParams.has("expired")
    ? "Your session expired. Sign in to continue."
    : "";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      const result = await signIn("credentials", {
        email: String(form.get("email") ?? ""),
        password: String(form.get("password") ?? ""),
        redirect: false,
      });
      if (!result || result.error) {
        setError("Sign-in failed. Check your credentials and try again.");
        return;
      }
      router.replace("/dashboard");
      router.refresh();
    } catch {
      setError("Sign-in is temporarily unavailable. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      {notice && <p role="status" className="text-sm text-slate-300">{notice}</p>}
      <div className="space-y-2">
        <label htmlFor="email" className="text-sm font-medium text-slate-200">Email</label>
        <input id="email" name="email" type="email" autoComplete="username" required maxLength={254}
          className="h-11 w-full rounded-lg border border-white/10 bg-black/20 px-3 text-sm text-white outline-none focus-visible:ring-2 focus-visible:ring-indigo-400" />
      </div>
      <div className="space-y-2">
        <label htmlFor="password" className="text-sm font-medium text-slate-200">Password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required maxLength={1024}
          className="h-11 w-full rounded-lg border border-white/10 bg-black/20 px-3 text-sm text-white outline-none focus-visible:ring-2 focus-visible:ring-indigo-400" />
      </div>
      {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
      <Button type="submit" disabled={pending} className="w-full bg-indigo-600 text-white hover:bg-indigo-500">
        {pending ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
