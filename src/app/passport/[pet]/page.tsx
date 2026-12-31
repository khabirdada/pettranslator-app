import {createClient} from "@/lib/supabase/server";
import {notFound,redirect} from "next/navigation";
import Passport from "./Passport";
import "@/components/passport-card.css";
import {z} from "zod";
export default async function Page({params}:{params:Promise<{pet:string}>}) {
  const {pet}=await params;
  if(!z.uuid().safeParse(pet).success) notFound();
  const db=await createClient();
  const {data:{user}}=await db.auth.getUser();
  if(!user) redirect("/login?next=/passport/"+pet);
  const [profile,card]=await Promise.all([
    db.from("pet_profiles").select("name,species").eq("user_id",user.id).eq("id",pet).maybeSingle(),
    db.from("behavior_passports").select("display_name,greeting,pause,settle,avoid,expires_at,updated_at,magnet_interest")
      .eq("user_id",user.id).eq("pet_id",pet).maybeSingle(),
  ]);
  if(!profile.data) notFound();
  if(card.error) throw Error("passport_unavailable");
  return <main className="pc-page space-y-5">
    <a className="underline print:hidden" href={"/journal/"+pet}>Back to journal</a>
    <Passport pet={pet} name={profile.data.name} species={profile.data.species} saved={card.data} />
  </main>;
}
