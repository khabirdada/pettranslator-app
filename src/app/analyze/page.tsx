import { createClient } from "@/lib/supabase/server";
import Member from "./Member";
import Guest from "./Guest";

export default async function AnalyzePage() {
  const {data:{user}} = await (await createClient()).auth.getUser();
  return user ? <Member /> : <Guest />;
}
