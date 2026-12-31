import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function Home({ searchParams }: { searchParams: Promise<{code?: string; error?: string}> }) {
  const {code, error} = await searchParams;
  if (code) redirect("/auth/callback?code=" + encodeURIComponent(code));
  if (error) redirect("/login?error=callback_failed");
  const { data: { user } } = await (await createClient()).auth.getUser();
  redirect(user ? "/dashboard" : "/analyze");
}
