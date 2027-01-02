"use client";

import Link from "next/link";
import { useState } from "react";
import type { FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, BookOpenCheck, LoaderCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Mode = "login" | "signup" | "forgot" | "update";

const messages: Record<Mode, { title: string; description: string; submit: string }> = {
  login: { title: "Welcome back", description: "Sign in to your private document workspace.", submit: "Sign in" },
  signup: { title: "Create your account", description: "Start a private workspace for your documents.", submit: "Create account" },
  forgot: { title: "Reset your password", description: "We’ll email you a secure password reset link.", submit: "Send reset link" },
  update: { title: "Choose a new password", description: "Set a new password for your DocuMind account.", submit: "Update password" },
};

function readableError(message: string, mode: Mode) {
  const normalized = message.toLowerCase();
  if (mode === "login" && /invalid login credentials|user not found|email not confirmed/.test(normalized)) {
    return /not confirmed/.test(normalized) ? "Please confirm your email address using the link we sent before signing in." : "Invalid email or password.";
  }
  if (mode === "signup" && /already registered|already exists/.test(normalized)) return "If this email is eligible, a confirmation message will arrive shortly.";
  if (/password.*(weak|short|characters)|at least \d+ characters/.test(normalized)) return "Choose a longer password that meets the requirements.";
  if (/rate limit|too many requests/.test(normalized)) return "Too many attempts. Wait a little and try again.";
  return "We couldn’t complete that request. Please try again.";
}

export function AuthForm({ mode }: { mode: Mode }) {
  const router = useRouter();
  const search = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const content = messages[mode];

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    setNotice("");
    const supabase = createClient();
    const callback = new URL("/auth/callback", window.location.origin);
    const nextPath = mode === "update" ? "/auth/update-password" : search.get("next") || "/dashboard";
    callback.searchParams.set("next", nextPath.startsWith("/") && !nextPath.startsWith("//") ? nextPath : "/dashboard");

    try {
      if (mode === "login") {
        const { error: authError } = await supabase.auth.signInWithPassword({ email, password });
        if (authError) throw authError;
        router.replace(nextPath.startsWith("/") && !nextPath.startsWith("//") ? nextPath : "/dashboard");
        router.refresh();
      } else if (mode === "signup") {
        const { error: authError } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: `${process.env.NEXT_PUBLIC_DEV_SUPABASE_REDIRECT_URL || callback.toString()}` },
        });
        if (authError) throw authError;
        setNotice("Check your email for a confirmation link. Confirm your address before signing in.");
      } else if (mode === "forgot") {
        const { error: authError } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: callback.toString() });
        if (authError) throw authError;
        setNotice("If an account exists for that email, a password reset link is on its way.");
      } else {
        const { error: authError } = await supabase.auth.updateUser({ password });
        if (authError) throw authError;
        setNotice("Your password has been updated.");
        window.setTimeout(() => router.replace("/dashboard"), 900);
      }
    } catch (cause) {
      setError(readableError(cause instanceof Error ? cause.message : "", mode));
    } finally {
      setPending(false);
    }
  }

  return <main className="flex min-h-dvh items-center justify-center px-4 py-10">
    <section className="w-full max-w-[420px] rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-9" aria-labelledby="auth-title">
      <Link href="/" className="mb-10 inline-flex items-center gap-2 text-sm font-semibold tracking-tight"><span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground"><BookOpenCheck aria-hidden="true" className="size-4" /></span>DocuMind</Link>
      <p className="mb-2 text-xs font-medium uppercase tracking-[0.16em] text-primary">Private by design</p>
      <h1 id="auth-title" className="font-heading text-2xl font-semibold tracking-tight">{content.title}</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{content.description}</p>
      <form onSubmit={submit} className="mt-7 flex flex-col gap-4">
        {mode !== "update" && <div className="flex flex-col gap-2"><label htmlFor="email" className="text-sm font-medium">Email</label><input id="email" name="email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} className="h-11 rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring" /></div>}
        {mode !== "forgot" && <div className="flex flex-col gap-2"><label htmlFor="password" className="text-sm font-medium">{mode === "update" ? "New password" : "Password"}</label><input id="password" name="password" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} required minLength={8} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} className="h-11 rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring" /></div>}
        {error && <p role="alert" className="rounded-lg border border-destructive/30 bg-secondary px-3 py-2 text-sm">{error}</p>}
        {notice && <p role="status" className="rounded-lg border border-border bg-secondary px-3 py-2 text-sm leading-relaxed">{notice}</p>}
        <button type="submit" disabled={pending} className="mt-1 flex h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60">{pending && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />}{pending ? "Please wait…" : content.submit}</button>
      </form>
      <div className="mt-6 flex flex-col gap-3 text-sm text-muted-foreground">
        {mode === "login" && <><Link href="/auth/forgot-password" className="text-primary hover:underline">Forgot password?</Link><p>New to DocuMind? <Link href="/auth/signup" className="font-medium text-primary hover:underline">Create an account</Link></p></>}
        {mode === "signup" && <p>Already have an account? <Link href="/auth/login" className="font-medium text-primary hover:underline">Sign in</Link></p>}
        {(mode === "forgot" || mode === "update") && <Link href="/auth/login" className="inline-flex items-center gap-1 text-primary hover:underline"><ArrowLeft className="size-3.5" aria-hidden="true" /> Back to sign in</Link>}
      </div>
      <p className="mt-8 border-t border-border pt-4 text-xs leading-relaxed text-muted-foreground">Your workspace is private. Document access remains unavailable until the secure, account-scoped storage migration is complete.</p>
    </section>
  </main>;
}
