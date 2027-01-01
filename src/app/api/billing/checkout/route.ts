// POST /api/billing/checkout
// Body: { interval: "monthly" | "annual" }
// Returns: { url } — the Stripe Checkout Session URL the client redirects to.
//
// Auth: required (must be logged in). The user's email is bound to the
// Stripe Customer; the user's Supabase id is passed as client_reference_id
// so the webhook can map subscription → profile without an extra round-trip.

import { NextResponse, type NextRequest } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { getStripe, tierToPriceId } from "@/lib/stripe";

const APP_URL =
  process.env.NEXT_PUBLIC_APP_URL || "https://app.pettranslator.ai";

export async function POST(req: NextRequest) {
  try {
    return await checkout(req);
  } catch {
    console.error("subscription_checkout_unavailable");
    return NextResponse.json({error:"checkout_unavailable"},{status:503});
  }
}

async function checkout(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  let body: { tier?: "premium" | "pro"; interval?: "monthly" | "annual" };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const tier = body.tier === "pro" ? "pro" : "premium";
  // Both Premium and Pro now have monthly + annual.
  const interval = body.interval === "monthly" ? "monthly" : "annual";
  const priceId = tierToPriceId(tier, interval);
  if (!priceId) {
    return NextResponse.json({ error: "price_not_configured" }, { status: 500 });
  }

  // Reuse an existing Stripe customer for this user if we've created one
  // before — prevents duplicate customer rows in Stripe when the same
  // user starts checkout twice.
  const svc = createServiceClient();
  const referralCode = req.cookies.get("pettranslator_ref")?.value?.toLowerCase();
  const { data: creatorPartner } = referralCode
    ? await svc
        .from("creator_partners")
        .select("id, code")
        .eq("code", referralCode)
        .eq("status", "active")
        .maybeSingle()
    : { data: null };
  const { data: profile } = await svc
    .from("profiles")
    .select("stripe_customer_id,subscription_status")
    .eq("id", user.id)
    .maybeSingle();
  if (!profile) return NextResponse.json({error:"profile_unavailable"},{status:503});
  if (profile.subscription_status==="active") return NextResponse.json({error:"You already have an active subscription."},{status:409});
  let customerId = profile?.stripe_customer_id ?? undefined;

  const stripe = getStripe();

  if (customerId) {
    const customer = await stripe.customers.retrieve(customerId);
    if (customer.deleted || customer.metadata.supabase_user_id !== user.id) {
      return NextResponse.json({error:"customer_unavailable"},{status:409});
    }
  } else {
    const customer = await stripe.customers.create({
      email: user.email ?? undefined,
      metadata: { supabase_user_id: user.id },
    },{idempotencyKey:"pt-customer-"+user.id});
    customerId = customer.id;
    await svc
      .from("profiles")
      .update({ stripe_customer_id: customerId, payment_provider: "stripe" })
      .eq("id", user.id).throwOnError();
  }

  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer: customerId,
    line_items: [{ price: priceId, quantity: 1 }],
    // client_reference_id is the *primary* link from Stripe → our DB
    // for the webhook handler. Customer metadata is the backup.
    client_reference_id: user.id,
    // We pre-create the customer. Let Checkout save the address it collects for tax.
    customer_update: { address: "auto" },
    automatic_tax: { enabled: true },
    // Let the customer apply discount codes at checkout (we may run
    // promos via Stripe Coupons later; cheap to enable now).
    allow_promotion_codes: true,
    // Where Stripe redirects after success/cancel.
    success_url: `${APP_URL}/dashboard?upgrade=success`,
    cancel_url: `${APP_URL}/pricing?upgrade=cancelled&intent=${tier}&interval=${interval}`,
    // Subscription-mode niceties
    subscription_data: {
      metadata: {
        supabase_user_id: user.id,
        ...(creatorPartner?.code ? { creator_ref: creatorPartner.code } : {}),
      },
    },
  }, {idempotencyKey:["pt-sub-address",user.id,tier,interval,creatorPartner?.id ?? "direct",Math.floor(Date.now()/300000)].join("-")});

  if (!session.url) throw new Error("missing_checkout_url");
  // A reporting outage must not block checkout. Retries keep the original session.
  try {
    const {data:source,error} = await svc.from("blog_sticky_clicks").select("id")
      .eq("user_id",user.id).abortSignal(AbortSignal.timeout(1200)).maybeSingle();
    if (error) throw error;
    if (source) {
      const {error:saveError}=await svc.from("blog_checkout_attempts").upsert({
        session_id:session.id,user_id:user.id,
        started_at:new Date(session.created*1000).toISOString(),
        expires_at:new Date(session.expires_at*1000).toISOString()
      },{onConflict:"session_id",ignoreDuplicates:true}).abortSignal(AbortSignal.timeout(1200));
      if (saveError) throw saveError;
    }
  } catch { console.warn("blog_checkout_start_unavailable"); }

  if (creatorPartner && session.id) {
    const { error: referralError } = await svc.from("creator_referrals").upsert(
      {
        creator_partner_id: creatorPartner.id,
        referred_user_id: user.id,
        stripe_checkout_session_id: session.id,
        status: "checkout_started",
      },
      { onConflict: "creator_partner_id,referred_user_id" },
    );
    if (referralError) {
      console.error("creator_referral_record_failed", referralError.message);
    }
  }

  return NextResponse.json({ url: session.url });
}
