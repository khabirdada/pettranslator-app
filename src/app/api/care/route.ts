import sharp from "sharp";
import {avatarVersion,cardSchema,digest} from "@/lib/passport";
import {createServiceClient} from "@/lib/supabase/server";

const headers={"Cache-Control":"private, no-store","Referrer-Policy":"no-referrer","X-Robots-Tag":"noindex, nofollow, noarchive"};
// Only the cropped portrait leaves the server, never the original, its
// location metadata, an object path or a separately usable storage URL.
async function thumbnail(path:string) {
  try {
    const {data}=await createServiceClient().storage.from("videos").download(path);
    if(!data || data.size>5*1024*1024) return null;
    const input=sharp(Buffer.from(await data.arrayBuffer()),{limitInputPixels:50_000_000});
    const {format}=await input.metadata();
    if(!format || !["jpeg","png","webp","heif"].includes(format)) return null;
    const photo=await input.rotate().resize(512,512,{fit:"cover"}).ensureAlpha()
      .composite([{input:Buffer.from('<svg width="512" height="512"><circle cx="256" cy="256" r="256"/></svg>'),blend:"dest-in"}])
      .webp({quality:85}).toBuffer();
    return "data:image/webp;base64,"+photo.toString("base64");
  } catch {
    return null;
  }
}

export async function POST(req:Request) {
  const unavailable=()=>new Response(null,{status:404,headers});
  if(req.headers.get("origin")!==new URL(req.url).origin || Number(req.headers.get("content-length"))>256) return unavailable();
  const body=await req.json().catch(()=>null);
  if(typeof body?.token!=="string" || !/^[A-Za-z0-9_-]{43}$/.test(body.token)) return unavailable();
  const db=createServiceClient();
  const {data}=await db.from("behavior_passports")
    .select("display_name,greeting,pause,settle,avoid,pet_id,user_id,shared_photo_version,expires_at")
    .eq("share_digest",digest(body.token)).gt("expires_at",new Date().toISOString()).maybeSingle();
  const card=cardSchema.safeParse(data);
  if(!data || !card.success) return unavailable();
  const {data:pet}=await db.from("pet_profiles")
    .select("species,photo_path").eq("user_id",data.user_id).eq("id",data.pet_id).maybeSingle();
  if(!pet) return unavailable();
  const approved=data.shared_photo_version;
  const photoUrl=approved && approved===avatarVersion(data.user_id,pet.photo_path)
    ? await thumbnail(pet.photo_path) : null;
  if(Date.parse(data.expires_at)<=Date.now()) return unavailable();
  return Response.json({card:card.data,species:pet.species==="cat"?"cat":"dog",photoUrl,expires:data.expires_at},{headers});
}
