import {createClient,createServiceClient} from "@/lib/supabase/server";
import {entrySchema,nextCheck,outcomes} from "@/lib/journal";
import {z} from "zod";

export async function POST(req:Request) {
  const db=await createClient();
  const {data:{user}}=await db.auth.getUser();
  if (!user) return new Response(null,{status:401});
  if (req.headers.get("origin")!==new URL(req.url).origin) return new Response(null,{status:403});
  const body=await req.json().catch(()=>null);
  const svc=createServiceClient();
  if (body?.action==="delete" || body?.action==="cancel") {
    if(!z.uuid().safeParse(body.id).success) return new Response(null,{status:400});
    const operation=body.action==="delete" ? db.from("pet_journal").delete()
      : svc.from("pet_journal").update({remind_at:null}).is("claimed_at",null);
    const saved=await operation.eq("user_id",user.id).eq("id",body.id).select("id").maybeSingle();
    return new Response(null,{status:saved.data?204:409});
  }
  const input=entrySchema.safeParse(body);
  if(!input.success) return new Response(null,{status:400});
  const {remind,...row}=input.data;
  const {data:pet}=await db.from("pet_profiles").select("id").eq("id",row.pet_id).eq("user_id",user.id).maybeSingle();
  if (!pet) return new Response(null,{status:404});
  if (row.analysis_id) {
    const report=await db.from("analyses").select("id").eq("id",row.analysis_id)
      .eq("pet_id",pet.id).eq("user_id",user.id).eq("status","complete").maybeSingle();
    if(!report.data) return new Response(null,{status:404});
  }
  if(remind) {
    const profile=await db.from("profiles").select("email_opt_out").eq("id",user.id).single();
    if(profile.data?.email_opt_out!==false) return new Response(null,{status:409});
  }
  const saved=await svc.from("pet_journal").insert({...row,user_id:user.id,
    observation:row.observation||outcomes[row.outcome],remind_at:remind?nextCheck(new Date()):null});
  return new Response(null,{status:saved.error?503:201});
}
