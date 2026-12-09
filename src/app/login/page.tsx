import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { LoginForm } from "@/components/auth/login-form";
import {
  BrainCircuit,
  Sparkles,
  TrendingUp,
  ShieldCheck,
  BarChart3,
  CheckCircle2,
} from "lucide-react";

export const instant = false;

export default async function LoginPage() {
  await connection();
  const session = await auth();
  const role = session?.user?.role;
  if (role === "admin" || role === "user") redirect("/dashboard");

  return (
    <main className="relative flex min-h-screen overflow-hidden bg-[#060913] text-foreground">
      {/* Ambient Background Layers */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-grid opacity-45"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 -left-32 h-[540px] w-[540px] rounded-full bg-indigo-600/20 blur-[130px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-40 right-0 h-[480px] w-[480px] rounded-full bg-violet-600/15 blur-[130px]"
      />

      {/* Left Column: Product Showcase & Intelligence Preview */}
      <section className="relative z-10 hidden lg:flex lg:w-[54%] flex-col justify-between border-r border-white/[0.07] bg-gradient-to-b from-white/[0.02] to-transparent p-12 xl:p-16">
        {/* Brand Lockup */}
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-indigo-600 to-violet-700 shadow-lg shadow-indigo-500/25 ring-1 ring-white/20">
            <BrainCircuit className="size-5 text-white" />
          </div>
          <div className="flex items-center gap-2">
            <span className="font-heading text-lg font-bold tracking-tight text-white">
              SentimentIQ
            </span>
            <span className="rounded-md border border-indigo-400/30 bg-indigo-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-indigo-300">
              AI
            </span>
          </div>
        </div>

        {/* Hero Copy + Live Preview Card */}
        <div className="my-auto max-w-xl space-y-8 py-8">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-500/25 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-300">
              <Sparkles className="size-3.5" />
              <span>AI-Powered Customer Feedback Intelligence</span>
            </div>
            <h1 className="font-heading text-4xl font-bold tracking-tight text-white xl:text-[42px] xl:leading-[1.12]">
              Turn raw customer voice into{" "}
              <span className="text-gradient">strategic clarity.</span>
            </h1>
            <p className="text-sm leading-relaxed text-slate-400 xl:text-base">
              Ingest multi-channel feedback, classify sentiment with AI, uncover
              recurring product friction, and generate executive-ready briefings in
              seconds.
            </p>
          </div>

          {/* Sleek Analytics Preview Card */}
          <div className="rounded-2xl border border-white/[0.08] bg-[#0B1022]/90 p-5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06),0_24px_60px_-24px_rgba(0,0,0,0.85)] backdrop-blur-xl">
            <div className="flex items-center justify-between border-b border-white/[0.06] pb-3.5">
              <div className="flex items-center gap-2">
                <BarChart3 className="size-4 text-indigo-400" />
                <span className="text-xs font-semibold text-slate-200">
                  Live Intelligence Snapshot
                </span>
              </div>
              <span className="rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-medium text-emerald-300">
                Workspace Preview
              </span>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-3">
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
                <p className="text-[11px] text-slate-400">Positive Rate</p>
                <p className="mt-1 font-heading text-xl font-bold tabular text-emerald-400">
                  68.4%
                </p>
              </div>
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
                <p className="text-[11px] text-slate-400">Top Theme</p>
                <p className="mt-1 truncate font-heading text-sm font-semibold text-white">
                  Checkout Speed
                </p>
              </div>
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
                <p className="text-[11px] text-slate-400">AI Briefings</p>
                <p className="mt-1 font-heading text-xl font-bold tabular text-indigo-300">
                  Instant
                </p>
              </div>
            </div>

            {/* Sentiment Distribution Bar */}
            <div className="mt-4 space-y-2">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>Sentiment Distribution</span>
                <span className="font-mono text-slate-300">68% Pos · 18% Neu · 14% Neg</span>
              </div>
              <div className="flex h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
                <div className="h-full w-[68%] bg-emerald-500/85" />
                <div className="h-full w-[18%] bg-slate-400/60" />
                <div className="h-full w-[14%] bg-rose-500/85" />
              </div>
            </div>
          </div>

          {/* 3 Compact Feature Highlights */}
          <div className="grid grid-cols-3 gap-4 pt-1">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-indigo-400" />
              <div>
                <p className="text-xs font-semibold text-slate-200">CSV &amp; Live API</p>
                <p className="text-[11px] text-slate-400">Deduplicated ingestion</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <TrendingUp className="mt-0.5 size-4 shrink-0 text-violet-400" />
              <div>
                <p className="text-xs font-semibold text-slate-200">Topic Clusters</p>
                <p className="text-[11px] text-slate-400">Evidence-linked trends</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-400" />
              <div>
                <p className="text-xs font-semibold text-slate-200">Demo Fallback</p>
                <p className="text-[11px] text-slate-400">Zero-downtime analysis</p>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>SentimentIQ Customer Intelligence Platform</span>
          <span className="font-mono">Protected Workspace</span>
        </div>
      </section>

      {/* Right Column: Authentication Form */}
      <section className="relative z-10 flex flex-1 flex-col items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-[420px] space-y-6">
          {/* Mobile Brand Header */}
          <div className="flex items-center justify-center gap-2.5 lg:hidden">
            <div className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-indigo-600 to-violet-700 shadow-md shadow-indigo-500/25 ring-1 ring-white/20">
              <BrainCircuit className="size-5 text-white" />
            </div>
            <span className="font-heading text-lg font-bold tracking-tight text-white">
              SentimentIQ
            </span>
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-[#0B1022]/85 p-7 sm:p-8 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06),0_24px_64px_-24px_rgba(0,0,0,0.85)] backdrop-blur-xl">
            <div className="mb-6 space-y-1.5">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-indigo-400">
                Workspace Access
              </p>
              <h2 className="font-heading text-2xl font-bold tracking-tight text-white">
                Welcome to SentimentIQ
              </h2>
              <p className="text-xs leading-relaxed text-slate-400">
                Sign in with your account or register a new reviewer account to
                explore the analytics workspace.
              </p>
            </div>

            <LoginForm />
          </div>

          <p className="text-center text-[11px] text-slate-500">
            Session protected with HttpOnly encrypted cookies and origin verification.
          </p>
        </div>
      </section>
    </main>
  );
}
