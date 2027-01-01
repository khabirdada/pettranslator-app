"use client";
import { useState } from "react";
import { track } from "@/lib/track";

export default function ReportOffer({id}:{id:string}) {
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");
  async function buy() {
    setBusy(true);
    track("upgrade_click",{tier:"single_pdf"});
    try {
      const res = await fetch("/api/analysis/"+id+"/checkout",{method:"POST"});
      const data = await res.json();
      if (data.unlocked) { window.location.reload(); return; }
      if (!res.ok || !data.url) throw Error();
      track("begin_checkout",{tier:"single_pdf",currency:"USD",value:2.99});
      window.location.assign(data.url);
    } catch {
      setMessage("Checkout isn’t available. If you’ve paid, reload the report or contact hello@pettranslator.ai.");
      setBusy(false);
    }
  }
  return <aside className="border border-rule rounded-2xl p-5 my-6 bg-paper-light space-y-3">
    <h2 className="text-2xl">Taking this report to your vet?</h2>
    <p>Download this report as a PDF for $2.99 plus applicable tax. Pay once, with no subscription. Reading it here stays free.</p>
    <button type="button" className="btn" onClick={buy} disabled={busy}>{busy?"Checking payment…":"Get this PDF · $2.99"}</button>
    {message && <p role="alert">{message}</p>}
    <div className="border-t border-rule pt-4 space-y-2">
      <h3 className="text-xl">Comparing changes over time?</h3>
      <p className="text-sm">Premium includes 30 analyses each month and PDF exports. You don’t need to buy this PDF separately.</p>
      <a className="btn btn-light" href="/pricing?intent=premium&interval=monthly" onClick={()=>track("upgrade_click",{tier:"premium",source:"report"})}>See Premium · $4.99/month</a>
    </div>
  </aside>;
}
