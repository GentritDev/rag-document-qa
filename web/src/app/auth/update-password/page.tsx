import { Suspense } from "react";
import { AuthForm } from "@/components/auth-form";

export default function UpdatePasswordPage() {
  return <Suspense><AuthForm mode="update" /></Suspense>;
}
