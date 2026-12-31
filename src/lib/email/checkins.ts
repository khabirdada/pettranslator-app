import {createServiceClient} from "@/lib/supabase/server";
import {sendEmail,unsubscribeUrl} from "./send";

// Claim all due notes for the same owner before sending a single generic
// reminder. Never include a pet name, report ID or journal text in an email.
export async function sendCheckins() {
  const db=createServiceClient();
  const now=new Date().toISOString();
  const due=await db.from("pet_journal").select("user_id").lte("remind_at",now)
    .is("claimed_at",null).order("remind_at").limit(100);
  if(due.error) throw due.error;
  const owners=[...new Set(due.data.map(row=>row.user_id))].slice(0,20);
  let sent=0,failed=0;
  await Promise.all(owners.map(async id=>{
    const claimed=await db.from("pet_journal").update({claimed_at:now}).eq("user_id",id)
      .lte("remind_at",now).is("claimed_at",null).select("id");
    if(claimed.error){failed++;return;}
    if(!claimed.data.length) return;
    const {data}=await db.from("profiles").select("email").eq("id",id).eq("email_opt_out",false).maybeSingle();
    if(!data?.email) return;
    try {
      const link="https://app.pettranslator.ai/dashboard";
      const stop=unsubscribeUrl(id);
      const intro="How did things go since your last note? If nothing came up, that’s useful to record too. No new photo is needed.";
      await sendEmail({to:data.email,tag:"journal-check-in",subject:"Your requested PetTranslator check-in",
        text:intro+"\nOpen your journal: "+link+"\nUnsubscribe: "+stop,
        html:"<p>"+intro+"</p><p><a href='"+link+"'>Go to your journal on the dashboard</a></p><p><a href='"+stop+"'>Unsubscribe</a></p>"});
      sent++;
    } catch {failed++;}
  }));
  return {sent,failed};
}
