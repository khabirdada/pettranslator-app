"use client";

import { useState } from "react";
import type { AnalysisResult } from "@/lib/ai/schema";
import { track } from "@/lib/track";

async function resize(file: File) {
  const image = await createImageBitmap(file);
  const scale = Math.min(1,1280/Math.max(image.width,image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width*scale);
  canvas.height = Math.round(image.height*scale);
  canvas.getContext("2d")!.drawImage(image,0,0,canvas.width,canvas.height);
  image.close();
  return new Promise<Blob>((resolve,reject) =>
    canvas.toBlob(blob => blob ? resolve(blob) : reject(), "image/jpeg", .85));
}

export default function Guest() {
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [report,setReport] = useState<AnalysisResult|null>(null);
  const [transfer,setTransfer] = useState("");
  async function save() {
    setBusy(true); setError("");
    try {
      const res = await fetch("/api/guest/save",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({transfer})});
      if (!res.ok) throw Error();
      track("preview_save_started");
      location.assign("/login?next=/save-preview");
    } catch {
      setError("We couldn’t carry this preview over. Keep this page open to read your report.");
      setBusy(false);
    }
  }
  async function submit(e:React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const photo = new FormData(e.currentTarget).get("photo");
    if (!(photo instanceof File) || !photo.size || photo.size > 15000000) {
      setError("Choose a JPEG, PNG or WebP up to 15 MB."); return;
    }
    setBusy(true); setError("");
    try {
      const body = await resize(photo);
      track("analysis_start",{mode:"guest",media:"image"});
      const res = await fetch("/api/guest",{method:"POST",body});
      if (res.status===429) {
        setError("The guest preview limit has been reached. Sign in to use your account allowance."); return;
      }
      if (!res.ok) throw Error();
      const {output,transfer} = await res.json();
      setTransfer(transfer ?? "");
      setReport(output);
      track(output.result_type==="analysis"?"analysis_complete":"analysis_refused",{mode:"guest",media:"image"});
    } catch {
      setError("We couldn’t analyze this photo. Try a smaller JPEG or sign in for the full uploader.");
    } finally { setBusy(false); }
  }
  return <main className="mx-auto max-w-2xl px-4 py-6 space-y-4 sm:px-6 sm:py-12 sm:space-y-6">
    <p className="label">Free guest preview · One photo</p>
    {!report ? <>
      <h1>What do you notice about your pet’s posture?</h1>
      <p>Choose a clear photo of one dog or cat. Include the ears, body and tail if you can. Leave people and private details out of the frame.</p>
      <form className="space-y-4 sm:space-y-5 rounded-2xl border border-rule p-4 sm:p-6 bg-paper-light" onSubmit={submit}>
        <label className="block">Pet photo (up to 15 MB)
          <input className="input guest-photo mt-2 w-full" name="photo" type="file" accept="image/jpeg,image/png,image/webp" required disabled={busy}/>
        </label>
        <p className="text-sm text-slate">We send the resized photo to our AI provider for analysis. This preview isn’t saved to your account. <a href="https://pettranslator.ai/privacy" className="underline" target="_blank" rel="noopener noreferrer">Privacy</a></p>
        <button className="btn" disabled={busy}>{busy?"Reading visible cues…":"Analyze my photo →"}</button>
        {busy && <p role="status">This usually takes about half a minute. Keep this page open.</p>}
        {error && <p role="alert" className="text-terra">{error}</p>}
      </form>
    </> : report.result_type==="refusal" ? <section role="status"><h1>About this photo</h1><p>{report.user_message}</p><p>{report.recommended_next_step}</p></section> :
    <article aria-live="polite" className="space-y-4">
      <h1>What’s visible</h1>
      {report.refer_to_professional && <p className="text-terra">Please discuss these signs with a qualified professional.</p>}
      <ul className="list-disc pl-6">{report.observed_markers.map((m,i)=><li key={i}>{m}</li>)}</ul>
      <h2>What it might mean</h2><p>{report.translation}</p>
      <p>Confidence: {report.confidence_score}%. {report.confidence_rationale}</p>
      <h2>What to try</h2>
      {report.action_plan_do?.map((s,i)=><p key={i}>Do: {s}</p>)}
      {report.action_plan_avoid?.map((s,i)=><p key={i}>Avoid: {s}</p>)}
      <p>{report.owner_action_plan}</p><p>{report.notes}</p>
      <p className="text-sm">This is an interpretation of a single moment, not a diagnosis. Only the report can be saved, not the photo.</p>
    </article>}
    <aside className="space-y-3 border-t border-rule pt-6">
      {transfer ? <>
        <h2>Keep this report</h2>
        <p>We’ll hold the report in this browser for up to 30 minutes from analysis. Sign in here to confirm. You’ll still have your three free account analyses.</p>
        <button onClick={save} disabled={busy} className="btn">{busy ? "Preparing…" : "Save this report →"}</button>
        {error && <p role="alert">{error}</p>}
      </> : <>
      <h2>Want to compare observations over time?</h2>
      <p>A free account includes three saved analyses, video uploads and a weekly view. You can also save one guest report after signing in.</p>
      <a href="/login?next=/analyze" className="btn btn-light">Sign in or create an account →</a>
      </>}
    </aside>
  </main>;
}
