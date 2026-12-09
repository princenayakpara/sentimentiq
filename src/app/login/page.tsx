import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/login-form";

export default async function LoginPage() {
  const session = await auth();
  if (session?.user?.role === "admin") redirect("/dashboard");
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#0B1020] px-4 py-12">
      <section className="w-full max-w-md rounded-2xl border border-white/10 bg-white/[0.035] p-8 shadow-2xl shadow-black/30">
        <div className="mb-8">
          <p className="text-sm font-semibold tracking-wide text-indigo-300">SENTIMENTIQ</p>
          <h1 className="mt-3 text-2xl font-semibold text-white">Welcome back</h1>
          <p className="mt-2 text-sm text-slate-400">Sign in to your workspace.</p>
        </div>
        <LoginForm />
      </section>
    </main>
  );
}
