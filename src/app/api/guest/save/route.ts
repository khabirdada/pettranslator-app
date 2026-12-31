import {NextRequest, NextResponse} from "next/server";
import {cookie,lifetime,readTicket} from "@/lib/preview";
import {reviewedResult} from "@/lib/ai/guardrails";
import {createClient, createServiceClient} from "@/lib/supabase/server";

const path = "/api/guest/save";
export async function POST(req:NextRequest) {
  if (req.headers.get("origin")!==req.nextUrl.origin) return new Response(null,{status:403});
  const key = process.env.CRON_SECRET;
  if (!key) return new Response(null,{status:503});
  const body = await req.json().catch(()=>null);
  const options = {httpOnly:true,secure:true,sameSite:"lax" as const,path};
  const clear = (res:NextResponse) => {
    for(let i=0;i<4;i++) res.cookies.set(cookie+i,"",{...options,maxAge:0});
    return res;
  };
  if (body?.discard===true) return clear(NextResponse.json({ok:true}));
  if (typeof body?.transfer==="string") {
    const preview = readTicket(body.transfer,key);
    if (!preview) return new Response(null,{status:410});
    const res = NextResponse.json({ok:true});
    const seconds = Math.ceil((preview.issued+lifetime*1000-Date.now())/1000);
    for (let i=0;i<4;i++) {
      const segment = body.transfer.slice(i*3000,(i+1)*3000);
      res.cookies.set(cookie+i,segment,{...options,maxAge:segment ? seconds : 0});
    }
    return res;
  }
  const {data:{user}} = await (await createClient()).auth.getUser();
  if (!user) return new Response(null,{status:401});
  if (body?.confirm!==true) return new Response(null,{status:400});
  const token = [0,1,2,3].map(i=>req.cookies.get(cookie+i)?.value??"").join("");
  const preview = readTicket(token,key);
  if (!preview) return new Response(null,{status:410});
  const result = reviewedResult(preview.output,true);
  if (result.result_type!=="analysis") return new Response(null,{status:422});
  const db = createServiceClient();
  const {error} = await db.from("analyses").insert({
    id:preview.id,user_id:user.id,storage_path:"",guest_preview:true,
    status:"complete",result_json:result,model:preview.model,prompt_version:preview.prompt_version,
    duration_ms:preview.duration_ms,inference_cost_usd:preview.cost_usd,
    completed_at:new Date(preview.issued).toISOString()
  });
  if (error) {
    if (error.code!=="23505") return new Response(null,{status:503});
    const {data} = await db.from("analyses").select("id").eq("id",preview.id).eq("user_id",user.id).maybeSingle();
    if (!data) return clear(NextResponse.json({error:"already_claimed"},{status:409}));
  }
  return clear(NextResponse.json({id:preview.id}));
}
