import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { RagWorkspace } from "@/components/rag-workspace";

async function AuthenticatedWorkspace() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login?next=%2Fdashboard");

  return <RagWorkspace userEmail={user.email ?? "Account"} />;
}

export default function DashboardPage() {
  return <Suspense fallback={null}><AuthenticatedWorkspace /></Suspense>;
}
