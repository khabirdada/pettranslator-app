import type Stripe from "stripe";
import { createServiceClient } from "@/lib/supabase/server";
import { getStripe } from "@/lib/stripe";

export const PDF_CENTS = 299;

export async function fulfillPdf(session: Stripe.Checkout.Session) {
  const meta = session.metadata;
  if (session.payment_status !== "paid") return false;
  if (meta?.kind !== "single_pdf" || !meta.analysis_id || !meta.attempt || !session.client_reference_id ||
      session.mode !== "payment" || session.currency !== "usd" || session.amount_subtotal !== PDF_CENTS ||
      !session.amount_total || session.amount_total < PDF_CENTS || typeof session.payment_intent !== "string") {
    throw new Error("invalid_pdf_order");
  }
  const {error} = await createServiceClient().from("pdf_orders")
    .update({paid_at:new Date().toISOString(),payment_id:session.payment_intent})
    .eq("user_id",session.client_reference_id).eq("analysis_id",meta.analysis_id)
    .eq("attempt",meta.attempt).eq("session_id",session.id).is("refunded_at",null)
    .select("analysis_id").single();
  if (error) throw error;
  return true;
}

export async function ownsPdf(userId:string, id:string, checkRefund=false) {
  const db = createServiceClient();
  const {data,error} = await db.from("pdf_orders").select("payment_id,paid_at,refunded_at,session_id")
    .eq("user_id",userId).eq("analysis_id",id).maybeSingle();
  if (error) throw error;
  if (!data?.session_id || data.refunded_at) return false;
  if (!data.paid_at) {
    const session = await getStripe().checkout.sessions.retrieve(data.session_id);
    if (session.status!=="complete") return false;
    return fulfillPdf(session);
  }
  if (checkRefund) {
    const intent = await getStripe().paymentIntents.retrieve(data.payment_id,{expand:["latest_charge"]});
    const charge = intent.latest_charge;
    if (!charge || typeof charge==="string" || !charge.paid || charge.disputed) return false;
    if (charge.refunded) {
      await db.from("pdf_orders").update({refunded_at:new Date().toISOString()}).eq("payment_id",intent.id);
      return false;
    }
  }
  return true;
}
