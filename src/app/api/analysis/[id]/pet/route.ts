import {createClient,createServiceClient} from "@/lib/supabase/server";
import {reviewedResult} from "@/lib/ai/guardrails";
import {z} from "zod";

export async function POST(req:Request,{params}:{params:Promise<{id:string}>}) {
  const db=await createClient();
  const {data:{user}}=await db.auth.getUser();
  if(!user) return new Response(null,{status:401});
  if(req.headers.get("origin")!==new URL(req.url).origin) return new Response(null,{status:403});
  const {id}=await params;
  const body=z.object({petId:z.uuid()}).safeParse(await req.json().catch(()=>null));
  if(!body.success || !z.uuid().safeParse(id).success) return new Response(null,{status:400});
  const petId=body.data.petId;
  const [pet,report]=await Promise.all([
    db.from("pet_profiles").select("species").eq("id",petId).eq("user_id",user.id).maybeSingle(),
    db.from("analyses").select("result_json").eq("id",id).eq("user_id",user.id).eq("status","complete").maybeSingle(),
  ]);
  if(!pet.data || !report.data) return new Response(null,{status:404});
  const result=reviewedResult(report.data.result_json);
  if(result.result_type!=="analysis" || result.species!==pet.data.species) return new Response(null,{status:422});
  const saved=await createServiceClient().from("analyses").update({pet_id:petId}).eq("id",id)
    .eq("user_id",user.id).is("pet_id",null).select("id").maybeSingle();
  return new Response(null,{status:saved.data?204:409});
}
