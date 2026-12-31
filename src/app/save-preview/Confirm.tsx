"use client";
import {useState} from "react";
import {track} from "@/lib/track";

export default function Confirm() {
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  async function save(confirm:boolean) {
    setBusy(true);
    try {
      const res = await fetch("/api/guest/save",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({confirm,discard:!confirm})});
      if (res.status===401) return location.assign("/login?next=/save-preview");
      if (res.status===410) return setError("The preview expired or isn’t in this browser. Try the browser you used for the preview.");
      if (res.status===409) return setError("This preview or account has already used its guest save. Check your dashboard.");
      if (!res.ok) throw Error();
      const data = await res.json();
      if (confirm) track("preview_saved");
      location.replace(confirm ? "/analysis/"+data.id : "/dashboard");
    } catch {setError("We couldn’t finish. Please try again.");}
    finally {setBusy(false);}
  }
  return <div className="space-y-4">
    <button className="btn" disabled={busy} onClick={()=>save(true)}>Save report</button>{" "}
    <button className="btn btn-light" disabled={busy} onClick={()=>save(false)}>Discard preview</button>
    {error && <p role="alert">{error}</p>}
  </div>;
}
