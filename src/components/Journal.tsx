"use client";
import {useState} from "react";
import {useRouter} from "next/navigation";
import {outcomes} from "@/lib/journal";
import {track} from "@/lib/track";

type Entry={id:string;created_at:string;situation:string;observation:string;response:string;outcome:keyof typeof outcomes;
  remind_at:string|null;claimed_at:string|null;analysis_id:string|null};

export default function Journal({petId,report,entries,mail}:{petId:string;report:string|null;entries:Entry[];mail:boolean}) {
  const router=useRouter();
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  async function send(body:object,form?:HTMLFormElement) {
    setBusy(true);setMessage("");
    try {
      const res=await fetch("/api/journal",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
      if(!res.ok) throw Error();
      if(form){
        form.reset();
        track("journal_entry_saved");
        setMessage("Saved to your private journal.");
      } else setMessage("Journal updated.");
      router.refresh();
    } catch {setMessage("Couldn’t save this change. Check that you’re still signed in and try again.");}
    finally {setBusy(false);}
  }
  return <section className="space-y-5">
    <form className="p-5 sm:p-7 bg-paper-light border border-rule rounded-2xl space-y-4 print:hidden"
      onSubmit={e=>{
        e.preventDefault();
        const fields=new FormData(e.currentTarget);
        if(!String(fields.get("observation")).trim() && fields.get("outcome")==="noted") return setMessage("Add an observation or choose a check-in.");
        send({...Object.fromEntries(fields),pet_id:petId,analysis_id:report,remind:fields.has("remind")},e.currentTarget);
      }}>
      <h2 className="text-2xl">{report?"Follow up on your report":"Add an observation"}</h2>
      {report && <a className="underline" href={"/analysis/"+report}>Review original report</a>}
      <p className="text-sm text-slate">Record what happened naturally. Don’t recreate a stressful situation for a check-in.</p>
      <label className="block">How did it go?
        <select className="input mt-1" name="outcome">{Object.entries(outcomes).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select>
      </label>
      <label className="block">What happened just before? <span className="text-sm text-slate">(optional)</span>
        <input className="input mt-1" name="situation" maxLength={200} placeholder="A visitor rang the bell"/>
      </label>
      <label className="block">What did you notice?
        <textarea className="input mt-1" rows={2} name="observation" maxLength={500} placeholder="Milo turned away and walked to his mat."/>
      </label>
      <label className="block">What happened next? <span className="text-sm text-slate">(optional)</span>
        <input className="input mt-1" name="response" maxLength={300} placeholder="He settled after a few minutes."/>
      </label>
      {mail && <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="remind"/>Email me a check-in tomorrow (one reminder per day).</label>}
      <button disabled={busy} className="btn">{busy?"Saving…":"Save private note"}</button>
      <p role="status">{message}</p>
    </form>
    <h2 className="text-2xl">Recent notes</h2>
    {entries.length===0 && <p className="text-slate">Your notes will appear here, starting with the most recent.</p>}
    {entries.map(item=><article key={item.id} className="border-t border-rule py-5 space-y-2 break-words break-inside-avoid">
      <p className="label">{new Date(item.created_at).toUTCString()} · {outcomes[item.outcome]}</p>
      {item.situation && <p><strong>Before:</strong> {item.situation}</p>}
      <p>{item.observation}</p>
      {item.response && <p><strong>After:</strong> {item.response}</p>}
      <div className="flex flex-wrap gap-4 text-sm underline print:hidden">
        {item.analysis_id && <a href={"/analysis/"+item.analysis_id}>Linked report</a>}
        {item.remind_at && !item.claimed_at && <button disabled={busy} onClick={()=>send({action:"cancel",id:item.id})}>Cancel reminder</button>}
        <button disabled={busy} onClick={()=>{if(confirm("Delete this journal note and its reminder?")) send({action:"delete",id:item.id});}}>Delete note</button>
      </div>
    </article>)}
  </section>;
}
