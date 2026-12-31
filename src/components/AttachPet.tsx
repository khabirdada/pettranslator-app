"use client";
import {useEffect,useState} from "react";
import {track} from "@/lib/track";

type Pet={id:string;name:string;species:string};
export default function AttachPet({id,species}:{id:string;species:string}) {
  const [pets,setPets]=useState<Pet[]>([]);
  const [picked,setPicked]=useState("");
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  useEffect(()=>{
    fetch("/api/pets").then(r=>r.json()).then(data=>{
      const matching=data.pets.filter((pet:Pet)=>pet.species===species);
      setPets(matching);
      if(matching.length===1) setPicked(matching[0].id);
    }).catch(()=>setMessage("Couldn’t load your pets. Reload to try again."));
  },[species]);
  async function save(e:React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const name=String(new FormData(e.currentTarget).get("name")??"").trim();
    let petId=picked;
    setBusy(true);setMessage("");
    try {
      if(!petId){
        const created=await fetch("/api/pets",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name,species})});
        const data=await created.json();
        if(created.status===402) return setMessage(data.message);
        if(!created.ok) throw Error();
        setPets(previous=>[...previous,data.pet]);
        setPicked(data.pet.id);
        petId=data.pet.id;
        track("pet_created",{source:"report"});
      }
      const saved=await fetch("/api/analysis/"+id+"/pet",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({petId})});
      if(!saved.ok) throw Error();
      track("pet_linked");
      location.reload();
    } catch {setMessage("Couldn’t link this report. Reload and choose your pet to try again.");}
    finally {setBusy(false);}
  }
  return <form onSubmit={save} className="mt-6 rounded-xl border border-rule p-5 bg-paper-light space-y-3">
    <h2 className="text-xl">Who’s in this report?</h2>
    <p className="text-sm">Keep observations for the same {species} together. You can skip this.</p>
    <div className="flex flex-wrap gap-3 items-center">
      {!!pets.length && <select aria-label="Choose pet" className="input sm:max-w-56" value={picked} onChange={e=>setPicked(e.target.value)}>
        {pets.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}<option value="">New {species}</option>
      </select>}
      {!picked && <input className="input sm:max-w-56" aria-label="Pet name" name="name" placeholder="Pet name" required maxLength={40}/>}
      <button className="btn btn-light" disabled={busy}>{busy?"Saving…":"Link to pet"}</button>
    </div>
    {message && <p role="alert">{message}</p>}
  </form>;
}
