import { createServiceClient } from "@/lib/supabase/server";
import { deliverStage } from "@/lib/email/deliver";
import { sendCheckins } from "@/lib/email/checkins";

export const maxDuration = 60;
export async function GET(req: Request) {
  if (!process.env.CRON_SECRET || req.headers.get("authorization") !== "Bearer " + process.env.CRON_SECRET)
    return Response.json({error:"unauthorized"},{status:401});
  if (!process.env.SMTP2GO_API_KEY && !process.env.RESEND_API_KEY)
    return Response.json({error:"mail_unconfigured"},{status:503});
  const db = createServiceClient();
  let sent = 0, failed = 0, remaining = 50;
  const now = Date.now();
  const checkins = await sendCheckins();
  // Descending order prevents sending several stages in the same run.
  for (const stage of [4,3,2,1] as const) {
    if (!remaining) break;
    const {data,error} = await db.from("profiles").select("id")
      .eq("onboarding_stage",stage-1).eq("email_opt_out",false)
      .gte("onboarding_started_at",new Date(now-21*86400000).toISOString())
      .lte("onboarding_started_at",new Date(now-[0,0,3,7,14][stage]*86400000).toISOString())
      .order("onboarding_started_at").limit(remaining);
    if (error) throw error;
    remaining -= data.length;
    for (let i=0; i<data.length && Date.now()-now<48000; i+=5) {
      await Promise.all(data.slice(i,i+5).map(async row => {
        try { if (await deliverStage(row.id,stage)) sent++; } catch { failed++; }
      }));
    }
  }
  return Response.json({sent,failed,checkins},{status: failed || checkins.failed ? 502 : 200});
}
