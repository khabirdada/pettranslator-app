import { after, NextResponse, type NextRequest } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { destination } from "@/lib/destination";
import { deliverStage } from "@/lib/email/deliver";

export async function GET(request: NextRequest) {
  const {searchParams, origin} = request.nextUrl;
  const code = searchParams.get("code");
  const next = destination(searchParams.get("next") || request.cookies.get("pt_next")?.value || null);
  if (code) {
    const client = await createClient();
    const { data, error } = await client.auth.exchangeCodeForSession(code);
    const user = data.user;
    if (!error && user?.email_confirmed_at && user.email) {
      const response = NextResponse.redirect(new URL(next, origin));
      response.cookies.delete("pt_next");
      // Enrol newly verified accounts only. Never blast historical signups.
      let first = false;
      if (Date.now() - Date.parse(user.created_at) < 48 * 3600000) {
        const {data: enrolled} = await createServiceClient().from("profiles")
          .update({onboarding_started_at: new Date().toISOString()})
          .eq("id",user.id).is("onboarding_started_at",null)
          .eq("onboarding_stage",0).select("id").maybeSingle();
        first = !!enrolled;
        if (first) after(async () => {
          try { await deliverStage(user.id, 1); }
          catch { console.error("welcome_deferred"); }
        });
      }
      response.cookies.set("pt_auth_event",first ? "sign_up" : "login",{maxAge:120,path:"/",sameSite:"lax",secure:true});
      return response;
    }
  }
  const retry = new URL("/login",origin);
  retry.searchParams.set("error","callback_failed");
  retry.searchParams.set("next",next);
  return NextResponse.redirect(retry);
}
