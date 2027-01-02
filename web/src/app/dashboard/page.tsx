import { redirect } from "next/navigation";
import Link from "next/link";
import { BookOpenCheck, LogOut, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/dashboard/sign-out";

export const instant = false;

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");

  return <main className="min-h-dvh bg-background text-foreground">
    <header className="flex h-16 items-center justify-between border-b border-border bg-card px-5 sm:px-8"><Link href="/" className="flex items-center gap-2.5 font-heading text-sm font-semibold"><span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground"><BookOpenCheck className="size-[18px]" aria-hidden="true" /></span>DocuMind</Link><div className="flex items-center gap-4"><span className="hidden max-w-56 truncate text-sm text-muted-foreground sm:block">{user.email}</span><form action={signOut}><button type="submit" className="inline-flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-sm font-medium hover:bg-secondary"><LogOut className="size-4" aria-hidden="true" />Sign out</button></form></div></header>
    <section className="mx-auto flex max-w-3xl flex-col px-5 py-16 sm:px-8"><div className="grid size-12 place-items-center rounded-xl bg-secondary text-primary"><ShieldCheck className="size-6" aria-hidden="true" /></div><p className="mt-6 text-xs font-semibold uppercase tracking-[0.16em] text-primary">Account verified</p><h1 className="mt-2 font-heading text-3xl font-semibold tracking-tight">Your private workspace</h1><p className="mt-4 max-w-xl text-sm leading-relaxed text-muted-foreground">Your account session is active. Document features are temporarily unavailable while the legacy shared index is replaced with account-scoped pgvector retrieval and private file storage. We’ll keep your files isolated rather than connect this account to the old shared index.</p><div className="mt-8 rounded-xl border border-border bg-card p-5"><h2 className="text-sm font-semibold">What’s being secured</h2><ul className="mt-3 flex flex-col gap-2 text-sm leading-relaxed text-muted-foreground"><li>Private PDF storage with owner-only access</li><li>Per-account document and conversation records</li><li>Retrieval constrained to the signed-in account</li></ul></div></section>
  </main>;
}
