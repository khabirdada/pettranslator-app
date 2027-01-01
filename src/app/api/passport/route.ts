import {z} from "zod";
import {avatarVersion,cardSchema,newShare} from "@/lib/passport";
import {createClient,createServiceClient} from "@/lib/supabase/server";

export async function POST(req:Request) {
  const db=await createClient();
  const {data:{user}}=await db.auth.getUser();
  if(!user) return new Response(null,{status:401});
  if(req.headers.get("origin")!==new URL(req.url).origin) return new Response(null,{status:403});
  const body=await req.json().catch(()=>null);
  if(!z.uuid().safeParse(body?.pet).success) return new Response(null,{status:400});
  const {data:pet}=await db.from("pet_profiles").select("id,photo_path").eq("id",body.pet).eq("user_id",user.id).maybeSingle();
  if(!pet) return new Response(null,{status:404});
  const table=createServiceClient().from("behavior_passports");
  const owner={user_id:user.id,pet_id:pet.id};
  const revoked={share_digest:null,expires_at:null,shared_photo_version:null};
  const fail=()=>new Response(null,{status:409});
  if(body.action==="delete"){
    const deleted=await table.delete().match(owner);
    return new Response(null,{status:deleted.error?503:204});
  }
  if(body.action==="save"){
    const parsed=cardSchema.safeParse(body.card);
    if(!parsed.success) return new Response(null,{status:400});
    const result=await table.upsert({...owner,...parsed.data,...revoked,updated_at:new Date().toISOString()},{onConflict:"pet_id",defaultToNull:false});
    return result.error?fail():new Response(null,{status:204});
  }
  if(body.action==="share" && body.confirm===true && typeof body.version==="string") {
    const photo = body.includePhoto===true ? avatarVersion(user.id,pet.photo_path) : null;
    if(body.includePhoto===true && (!photo || body.photoVersion!==photo)) return fail();
    const {token,...access}=newShare();
    const saved=await table.update({...access,shared_photo_version:photo}).match(owner).eq("updated_at",body.version).select("pet_id").maybeSingle();
    if(!saved.data) return fail();
    return Response.json({token,expires:access.expires_at,includesPhoto:!!photo},{headers:{"Cache-Control":"private, no-store"}});
  }
  if(body.action==="revoke" || (body.action==="interest" && typeof body.interested==="boolean")) {
    const updated=await table.update(body.action==="revoke"?revoked:{magnet_interest:body.interested})
      .match(owner).select("pet_id").maybeSingle();
    return updated.data?new Response(null,{status:204}):fail();
  }
  return new Response(null,{status:400});
}
