"use client";
import PassportCard, {fields} from "@/components/PassportCard";
import {useState} from "react";
import {track} from "@/lib/track";

type Card=Record<keyof typeof fields,string>&{display_name:string;updated_at:string;expires_at:string|null;magnet_interest:boolean;includesPhoto:boolean};
export default function Passport({pet,name,species,photoUrl,photoVersion,saved}:{pet:string;name:string;species:string;photoUrl:string|null;photoVersion:string|null;saved:Card|null}) {
  const [editing,setEditing]=useState(!saved);
  const [includePhoto,setIncludePhoto]=useState(false);
  const [sharedPhoto,setSharedPhoto]=useState(!!saved?.includesPhoto);
  const [url,setUrl]=useState("");
  const [expires,setExpires]=useState(saved?.expires_at??null);
  const [interest,setInterest]=useState(!!saved?.magnet_interest);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  async function change(action:string,fields:Record<string,unknown>={}) {
    setBusy(true);setMessage("");
    try {
      const res=await fetch("/api/passport",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({pet,action,...fields})});
      if(action==="share" && res.status===409) {
        setMessage("The passport or profile photo changed. Reload the page and check it before sharing.");
        return;
      }
      if(!res.ok) throw Error();
      if(action==="share"){
        const json=await res.json();
        setUrl(location.origin+"/care#"+json.token);
        setExpires(json.expires);
        setSharedPhoto(json.includesPhoto===true);
        setIncludePhoto(false);
        track("passport_shared");
      } else if(action==="revoke"){
        setSharedPhoto(false);setIncludePhoto(false);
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
    {editing ? <form className="space-y-4" onSubmit={e=>{
      e.preventDefault();
      change("save",{card:Object.fromEntries(new FormData(e.currentTarget))});
    }}>
      <p className="label">Behavior passport · Owner instructions</p>
      <h1>Meet {name}</h1>
      <p>What should a sitter know? Keep addresses, door codes, medical details and contact information off this card. Your pet’s profile photo appears on your printable copy. You choose whether to include the photo when sharing.</p>
      <label className="block">Name on card<input name="display_name" className="input mt-1" required maxLength={40} defaultValue={saved?.display_name??name}/></label>
      {(Object.keys(fields) as (keyof typeof fields)[]).map(key=><label className="block" key={key}>{fields[key]}{key==="avoid"?" (optional)":""}
        <textarea className="input mt-1" name={key} maxLength={140} required={key!=="avoid"} rows={2} defaultValue={saved?.[key]}/>
      </label>)}
      <p className="text-sm">Saving keeps this card private and revokes any previous link.</p>
      <button className="btn" disabled={busy}>Save privately</button>{" "}
      {saved && <button className="btn btn-light" type="button" onClick={()=>setEditing(false)}>Cancel</button>}
    </form> : saved && <>
      <PassportCard card={saved} species={species} photoUrl={photoUrl} url={url} expires={expires} />
      <div className="flex items-center gap-3 flex-wrap print:hidden">
        <button className="btn" onClick={()=>window.print()}>Print passport</button>
        <button className="btn btn-light" onClick={()=>setEditing(true)} disabled={busy}>Edit card</button>
        <button className="ml-auto text-sm underline" disabled={busy} onClick={()=>{if(confirm("Delete this passport and revoke its link?")) change("delete");}}>Delete card</button>
      </div>
      <section className="space-y-3 py-5 border-y border-rule print:hidden">
        <h2 className="text-2xl">Share with a caregiver</h2>
        <p>Anyone with the link or QR code can see the name and care notes for seven days. Only share with someone you trust. Revoking a link can’t remove saved or printed copies.</p>
        {expires && <p className="text-sm">Last link: {sharedPhoto?"with profile photo":"illustration only"}. Expiry: {new Date(expires).toUTCString()}</p>}
        {url && <div className="space-y-2">
          <input className="input" aria-label="Caregiver link" readOnly value={url} onFocus={e=>e.target.select()}/>
          <button className="btn" onClick={async()=>{try{await navigator.clipboard.writeText(url);setMessage("Copied.");}catch{setMessage("Select and copy the link above.");}}}>Copy link</button>
          <p className="text-sm">Copy this link before leaving. We can’t show the same link again.</p>
        </div>}
        {photoVersion ? <label className="flex gap-3 items-start rounded-xl p-4 bg-paper-light border border-rule cursor-pointer">
          <input type="checkbox" className="mt-1 size-5 shrink-0 accent-[#133f38]" checked={includePhoto} disabled={busy}
            onChange={event=>setIncludePhoto(event.target.checked)} />
          <span><strong>Include pet photo in {expires?"the new":"this"} link and QR code</strong>
            <span className="block text-sm mt-1">Leave unchecked to use the illustration. Changing the profile photo won’t share the new one.</span>
          </span>
        </label> : <p className="text-sm">This link will use an illustration. <a href="/pets" className="underline">Manage profile photos</a></p>}
        <div className="flex flex-wrap gap-3">
          <button className="btn btn-light" disabled={busy} onClick={()=>{if(confirm("Share these notes with "+(includePhoto?"the current pet photo":"an illustration")+" for seven days? Any previous link will stop working.")) change("share",{confirm:true,version:saved.updated_at,includePhoto,photoVersion:includePhoto?photoVersion:null});}}>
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
    <p className="print:hidden" role="status">{message}</p>
  </div>;
}
