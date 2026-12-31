"use client";
import { useState } from "react";

export default function BillingButton() {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  async function open() {
    setBusy(true);
    setFailed(false);
    try {
      const res = await fetch("/api/billing/portal", {method:"POST"});
      if (res.status === 401) return location.assign("/login?next=/dashboard");
      if (!res.ok) throw Error();
      const target = new URL((await res.json()).url);
      if (target.origin !== "https://billing.stripe.com") throw Error();
      location.assign(target.href);
    } catch {
      setBusy(false);
      setFailed(true);
    }
  }
  return <div>
    <button className="btn btn-light" onClick={open} disabled={busy}>
      {busy ? "Opening Stripe…" : "Manage billing or cancel"}
    </button>
    {failed && <p role="alert">Could not open Stripe. Try again or email <a href="mailto:hello@pettranslator.ai">hello@pettranslator.ai</a>.</p>}
  </div>;
}
