import {createClient,createServiceClient} from "@/lib/supabase/server";
import {notFound,redirect} from "next/navigation";
import Passport from "./Passport";
import "@/components/passport-card.css";
import {z} from "zod";

// Only sign an avatar minted by the profile uploader, never an analysis upload.
async function profilePhoto(userId: string, path: string | null) {
  const prefix = userId + "/pets/";
  if (!path?.startsWith(prefix) || !/^[a-z0-9_-]+\.(jpg|jpeg|png|webp|heic|heif)$/i.test(path.slice(prefix.length))) return null;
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
    db.from("behavior_passports").select("display_name,greeting,pause,settle,avoid,expires_at,updated_at,magnet_interest")
      .eq("user_id",user.id).eq("pet_id",pet).maybeSingle(),
  ]);
  if(!profile.data) notFound();
  if(card.error) throw Error("passport_unavailable");
  const photoUrl = card.data ? await profilePhoto(user.id, profile.data.photo_path) : null;
  return <main className="pc-page space-y-5">
    <a className="underline print:hidden" href={"/journal/"+pet}>Back to journal</a>
    <Passport pet={pet} name={profile.data.name} species={profile.data.species} photoUrl={photoUrl} saved={card.data} />
  </main>;
}
