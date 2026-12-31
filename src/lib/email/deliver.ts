import { createServiceClient } from "@/lib/supabase/server";
import { emailForStage } from "./onboarding";
import { sendEmail, unsubscribeUrl } from "./send";

export async function deliverStage(id: string, stage: 1|2|3|4) {
  if (!process.env.SMTP2GO_API_KEY && !process.env.RESEND_API_KEY) throw new Error("mail_unconfigured");
  const db = createServiceClient();
  const claim = new Date().toISOString();
  const {data, error} = await db.from("profiles").update({onboarding_claimed_at:claim})
    .eq("id",id).eq("onboarding_stage",stage-1).eq("email_opt_out",false)
    .not("onboarding_started_at","is",null)
    .or("onboarding_claimed_at.is.null,onboarding_claimed_at.lt."+new Date(Date.now()-3600000).toISOString())
    .select("email").maybeSingle();
  if (error) throw error;
  if (!data) return false;
  const payload = emailForStage(stage)({greetingName:"",unsubscribeUrl:unsubscribeUrl(id)});
  await sendEmail({...payload,to:data.email,tag:"onboarding-"+stage});
  const saved = await db.from("profiles").update({onboarding_stage:stage,onboarding_claimed_at:null})
    .eq("id",id).eq("onboarding_claimed_at",claim);
  if (saved.error) throw saved.error;
  return true;
}
