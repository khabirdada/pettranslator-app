import { reviewedResult } from "@/lib/ai/guardrails";
import { NextRequest } from "next/server";
import { randomUUID } from "node:crypto";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { getStripe } from "@/lib/stripe";
import { PDF_CENTS, fulfillPdf } from "@/lib/pdf-order";

export async function POST(req:NextRequest,{params}:{params:Promise<{id:string}>}) {
  const {data:{user}} = await (await createClient()).auth.getUser();
  if (!user) return new Response(null,{status:401});
  if (req.headers.get("origin")!==req.nextUrl.origin) return new Response(null,{status:403});
  const {id} = await params;
  const db = createServiceClient();
  const [report,profile] = await Promise.all([
    db.from("analyses").select("id,result_json").eq("id",id).eq("user_id",user.id).eq("status","complete").maybeSingle(),
    db.from("profiles").select("subscription_status,is_tester,tester_expires_at").eq("id",user.id).single(),
  ]);
  if (report.data?.result_json?.result_type!=="analysis") return new Response(null,{status:404});
  const result = reviewedResult(report.data.result_json);
  if (result.result_type !== "analysis" || result.refer_to_professional) return new Response(null,{status:409});
  const account = profile.data;
  if (profile.error || !account) return new Response(null,{status:503});
  if (account.subscription_status==="active" || (account.is_tester && (!account.tester_expires_at || Date.parse(account.tester_expires_at)>Date.now())))
    return Response.json({unlocked:true});
  const order = {analysis_id:report.data.id,user_id:user.id};
  const created = await db.from("pdf_orders").upsert(order,{onConflict:"analysis_id",ignoreDuplicates:true});
  if (created.error) throw created.error;
  const {data:row,error} = await db.from("pdf_orders").select("*").match(order).single();
  if (error) throw error;
  if (row.paid_at && !row.refunded_at) return Response.json({unlocked:true});
  const stripe = getStripe();
  let attempt = row.attempt;
  if (row.session_id) {
    const existing = await stripe.checkout.sessions.retrieve(row.session_id);
    if (existing.status==="open") return Response.json({url:existing.url});
    if (existing.status==="complete" && !row.refunded_at) {
      if (await fulfillPdf(existing)) return Response.json({unlocked:true});
      return new Response(null,{status:409});
    }
    if (!row.refunded_at && existing.status!=="expired") return new Response(null,{status:409});
    attempt = randomUUID();
    const reset = await db.from("pdf_orders").update({attempt,session_id:null,paid_at:null,payment_id:null,refunded_at:null})
      .match(order).eq("attempt",row.attempt).select("analysis_id").maybeSingle();
    if (!reset.data) return new Response(null,{status:409});
  }
  const back = (process.env.NEXT_PUBLIC_APP_URL || "https://app.pettranslator.ai") + "/analysis/" + order.analysis_id;
  const session = await stripe.checkout.sessions.create({
    mode:"payment",payment_method_types:["card"],customer_email:user.email,client_reference_id:user.id,
    metadata:{kind:"single_pdf",analysis_id:order.analysis_id,attempt},
    automatic_tax:{enabled:true},
    line_items:[{quantity:1,price_data:{currency:"usd",unit_amount:PDF_CENTS,tax_behavior:"exclusive",
      product_data:{name:"PetTranslator · Single report PDF",description:"One report only. No subscription."}}}],
    success_url:back+"?pdf=return",cancel_url:back,
  },{idempotencyKey:"pdf-"+attempt});
  const saved = await db.from("pdf_orders").update({session_id:session.id}).match(order)
    .eq("attempt",attempt).select("analysis_id").single();
  if (saved.error || !session.url) throw new Error("pdf_checkout_not_saved");
  return Response.json({url:session.url});
}
