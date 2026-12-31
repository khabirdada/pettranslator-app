// POST /api/billing/portal
// Returns: { url } — the Stripe Billing Portal session URL.
//
// Customer self-serve: update card, cancel subscription, see invoices,
// download receipts. Stripe owns the UI; we just hand them off.

import { NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { getStripe } from "@/lib/stripe";

const APP_URL =
  process.env.NEXT_PUBLIC_APP_URL || "https://app.pettranslator.ai";

export async function POST(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  if (req.headers.get("origin") !== new URL(req.url).origin) {
    return NextResponse.json({error:"invalid_origin"},{status:403});
  }
  const svc = createServiceClient();
  const { data: profile } = await svc
    .from("profiles")
    .select("stripe_customer_id")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile?.stripe_customer_id) {
    // User has no Stripe customer yet (never subscribed). Surface a
    // friendly error rather than 500 — the client can route them to /pricing.
    return NextResponse.json(
      { error: "no_subscription" },
      { status: 404 },
    );
  }

  try {
    const stripe = getStripe();
    const customer = await stripe.customers.retrieve(profile.stripe_customer_id);
    if (customer.deleted || customer.metadata.supabase_user_id !== user.id) {
      return NextResponse.json({error:"customer_mismatch"},{status:403});
    }
    const configs = await stripe.billingPortal.configurations.list({active:true,limit:100});
    const portal = configs.data.find(c => c.metadata?.purpose === "pettranslator_billing_v1"
      && c.features.subscription_cancel.enabled && c.features.subscription_cancel.mode === "at_period_end");
    if (!portal) throw Error("portal_unavailable");
    const session = await stripe.billingPortal.sessions.create({
      configuration: portal.id,
      customer: customer.id,
      return_url: `${APP_URL}/dashboard`,
    });
    return NextResponse.json({ url: session.url },{headers:{"Cache-Control":"private, no-store"}});
  } catch {
    return NextResponse.json({error:"billing_unavailable"},{status:503});
  }
}
