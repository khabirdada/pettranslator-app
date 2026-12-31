import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import Confirm from "./Confirm";

export default async function SavePreview() {
  const {data:{user}} = await (await createClient()).auth.getUser();
  if (!user) redirect("/login?next=/save-preview");
  return <main className="mx-auto max-w-xl px-6 py-16 space-y-5">
    <h1>Keep your guest report?</h1>
    <p>Save the report without the photo to <strong className="break-all">{user.email}</strong>. This won’t use an account analysis.</p>
    <Confirm />
    <a href="/dashboard" className="block underline">Go to dashboard</a>
  </main>;
}
