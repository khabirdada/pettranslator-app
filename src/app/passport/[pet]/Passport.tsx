"use client";
import {QRCodeSVG} from "qrcode.react";
import {useState} from "react";
import {track} from "@/lib/track";

const fields={greeting:"How to greet me",pause:"When I need space",settle:"What helps me settle",avoid:"Please avoid"};
type Card=Record<keyof typeof fields,string>&{display_name:string;updated_at:string;expires_at:string|null;magnet_interest:boolean};
export default function Passport({pet,name,saved}:{pet:string;name:string;saved:Card|null}) {
  const [editing,setEditing]=useState(!saved);
  const [url,setUrl]=useState("");
  const [expires,setExpires]=useState(saved?.expires_at??null);
  const [interest,setInterest]=useState(!!saved?.magnet_interest);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  async function change(action:string,fields:Record<string,unknown>={}) {
    setBusy(true);setMessage("");
    try {
      const res=await fetch("/api/passport",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({pet,action,...fields})});
      if(!res.ok) throw Error();
      if(action==="share"){
        const json=await res.json();
        setUrl(location.origin+"/care#"+json.token);
        setExpires(json.expires);
        track("passport_shared");
      } else if(action==="revoke"){
        setUrl("");setExpires(null);setMessage("The previous link and QR code no longer open this passport.");
      } else if(action==="interest"){
        setInterest(!interest);
        setMessage(interest?"Interest removed.":"Interest recorded. No order was placed.");
      } else {
        if(action==="save") track("passport_saved");
        location.reload();
      }
    } catch {setMessage("Couldn’t update this card. Check your connection or reload before trying again.");}
    finally {setBusy(false);}
  }
  return <div className="space-y-5 break-words">
    <p className="label">Behavior passport · Owner instructions</p>
    {editing ? <form className="space-y-4" onSubmit={e=>{
      e.preventDefault();
      change("save",{card:Object.fromEntries(new FormData(e.currentTarget))});
    }}>
      <h1>Meet {name}</h1>
      <p>What should a sitter know? Keep addresses, door codes, medical details and contact information off this card. Your journal, photos and reports stay private.</p>
      <label className="block">Name on card<input name="display_name" className="input mt-1" required maxLength={40} defaultValue={saved?.display_name??name}/></label>
      {(Object.keys(fields) as (keyof typeof fields)[]).map(key=><label className="block" key={key}>{fields[key]}{key==="avoid"?" (optional)":""}
        <textarea className="input mt-1" name={key} maxLength={140} required={key!=="avoid"} rows={2} defaultValue={saved?.[key]}/>
      </label>)}
      <p className="text-sm">Saving keeps this card private and revokes any previous link.</p>
      <button className="btn" disabled={busy}>Save privately</button>{" "}
      {saved && <button className="btn btn-light" type="button" onClick={()=>setEditing(false)}>Cancel</button>}
    </form> : saved && <>
      <article className="bg-paper-light border border-rule p-6 sm:p-8 rounded-2xl space-y-5">
        <h1>Meet <em className="text-terra">{saved.display_name}</em></h1>
        {(Object.keys(fields) as (keyof typeof fields)[]).map(key=>saved[key] && <section key={key}>
          <h2 className="text-2xl">{fields[key]}</h2><p>{saved[key]}</p>
        </section>)}
        {url && <div className="text-center">
          <QRCodeSVG value={url} size={176} marginSize={4} className="mx-auto" title="Scan to view this passport"/>
          <p className="text-sm">Link expires {new Date(expires!).toUTCString()}</p>
        </div>}
      </article>
      <div className="flex gap-4 flex-wrap print:hidden">
        <button className="underline" onClick={()=>setEditing(true)} disabled={busy}>Edit card</button>
        <button className="underline" onClick={()=>window.print()}>Print</button>
        <button className="underline" disabled={busy} onClick={()=>{if(confirm("Delete this passport and revoke its link?")) change("delete");}}>Delete card</button>
      </div>
      <section className="space-y-3 py-5 border-y border-rule print:hidden">
        <h2 className="text-2xl">Share with a caregiver</h2>
        <p>Anyone with the link or QR code can read this card for seven days. Only share it with someone you trust. A new link replaces the previous one. Revoking access can’t remove printed or saved copies.</p>
        {expires && <p>Last link expiry: {new Date(expires).toUTCString()}</p>}
        {url && <div className="space-y-2">
          <input className="input" aria-label="Caregiver link" readOnly value={url} onFocus={e=>e.target.select()}/>
          <button className="btn" onClick={async()=>{try{await navigator.clipboard.writeText(url);setMessage("Copied.");}catch{setMessage("Select and copy the link above.");}}}>Copy link</button>
          <p className="text-sm">Copy this link before leaving. We can’t show the same link again.</p>
        </div>}
        <div className="flex flex-wrap gap-3">
          <button className="btn btn-light" disabled={busy} onClick={()=>{if(confirm("Share the instructions shown above for seven days? Any previous link will stop working.")) change("share",{confirm:true,version:saved.updated_at});}}>
            {expires?"Replace link and QR":"Create link and QR"}
          </button>
          {expires && <button className="underline" disabled={busy} onClick={()=>change("revoke")}>Revoke link</button>}
        </div>
      </section>
      <section className="print:hidden space-y-2">
        <h2 className="text-xl">Would you put this on your fridge?</h2>
        <p>We’re considering a personalized magnet for $19.99 including US shipping. This is an interest check only. No order, payment or email signup.</p>
        <button className="underline" disabled={busy} onClick={()=>change("interest",{interested:!interest})}>{interest?"Remove my interest":"I’d be interested"}</button>
      </section>
    </>}
    <p role="status">{message}</p>
  </div>;
}
