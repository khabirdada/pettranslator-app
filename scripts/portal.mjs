import Stripe from "stripe";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
const product = (await stripe.prices.retrieve(process.env.STRIPE_PRICE_YEARLY,{expand:["product"]})).product;
if (product.name !== "PetTranslator Subscription") throw Error("Unexpected product");
const marker = "pettranslator_billing_v1";
const configs = await stripe.billingPortal.configurations.list({limit:100});
let config = configs.data.find(c=>c.metadata?.purpose===marker);
if (!config && process.argv.includes("--configure")) {
  config = await stripe.billingPortal.configurations.create({
    name:"PetTranslator billing",
    business_profile:{headline:"Manage your PetTranslator subscription"},
    default_return_url:"https://app.pettranslator.ai/dashboard",
    features:{
      subscription_cancel:{enabled:true,mode:"at_period_end",proration_behavior:"none"},
      invoice_history:{enabled:true},
      payment_method_update:{enabled:true},
    },
    metadata:{purpose:marker},
  }, {idempotencyKey:marker});
}
if (!config) throw Error("Portal is not configured");
const portal = await stripe.billingPortal.configurations.retrieve(config.id);
const cancel = portal.features.subscription_cancel;
if (!portal.active || !cancel.enabled || cancel.mode !== "at_period_end") throw Error("Portal settings mismatch");
console.log({live:portal.livemode,active:portal.active,cancellation:cancel.mode,methods:portal.features.payment_method_update.enabled,invoices:portal.features.invoice_history.enabled});
for (const hook of (await stripe.webhookEndpoints.list()).data.filter(x=>x.url.includes("pettranslator.ai")))
  console.log(hook.status,hook.api_version,hook.enabled_events);
