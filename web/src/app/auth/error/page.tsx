import Link from "next/link";

export default function AuthErrorPage() {
  return <main className="flex min-h-dvh items-center justify-center p-5"><section className="w-full max-w-md rounded-2xl border border-border bg-card p-8 text-center"><h1 className="font-heading text-2xl font-semibold">That link is no longer valid</h1><p className="mt-3 text-sm leading-relaxed text-muted-foreground">Request a fresh verification or password reset link, then open it from your inbox.</p><Link href="/auth/login" className="mt-6 inline-flex rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground">Return to sign in</Link></section></main>;
}
