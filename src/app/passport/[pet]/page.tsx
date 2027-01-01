import {createClient,createServiceClient} from "@/lib/supabase/server";
import {notFound,redirect} from "next/navigation";
import {avatarVersion} from "@/lib/passport";
import Passport from "./Passport";
import "@/components/passport-card.css";
import {z} from "zod";

// Only sign an avatar minted by the profile uploader, never an analysis upload.
async function profilePhoto(path:string) {
  try {
    const {data} = await createServiceClient().storage.from("videos").createSignedUrl(path, 900);
    return data?.signedUrl ?? null;
  } catch {
    return null; // The passport is still printable if storage is unavailable.
  }
}

export default async function Page({params}:{params:Promise<{pet:string}>}) {
  const {pet}=await params;
  if(!z.uuid().safeParse(pet).success) notFound();
  const db=await createClient();
  const {data:{user}}=await db.auth.getUser();
  if(!user) redirect("/login?next=/passport/"+pet);
  const [profile,card]=await Promise.all([
    db.from("pet_profiles").select("name,species,photo_path").eq("user_id",user.id).eq("id",pet).maybeSingle(),
    db.from("behavior_passports").select("display_name,greeting,pause,settle,avoid,expires_at,updated_at,magnet_interest,shared_photo_version")
      .eq("user_id",user.id).eq("pet_id",pet).maybeSingle(),
  ]);
  if(!profile.data) notFound();
  if(card.error) throw Error("passport_unavailable");
  const version = avatarVersion(user.id, profile.data.photo_path);
  const photoUrl = card.data && version ? await profilePhoto(profile.data.photo_path) : null;
  return <main className="pc-page space-y-5">
    <a className="underline print:hidden" href={"/journal/"+pet}>Back to journal</a>
    <Passport pet={pet} name={profile.data.name} species={profile.data.species} photoUrl={photoUrl} photoVersion={photoUrl ? version : null}
      saved={card.data ? {...card.data, includesPhoto:!!version && card.data.shared_photo_version===version} : null} />
  </main>;
}
