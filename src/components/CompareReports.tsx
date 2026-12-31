"use client";
import {useState} from "react";

export type Snapshot = {id:string;time:string;context:string;markers:string[];hidden:string[];video:boolean;frames:string[]};
export default function CompareReports({reports}:{reports:Snapshot[]}) {
  const [before,setBefore]=useState(1);
  const [after,setAfter]=useState(0);
  if(reports.length<2) return null;
  return <section className="space-y-4">
    <h2 className="text-2xl">Compare two reports</h2>
    <p className="text-sm">Choose similar situations. Framing and timing can change what’s visible. A difference on its own doesn’t show improvement or explain a cause.</p>
    <div className="grid sm:grid-cols-2 gap-4">
      {[before,after].map((idx,i)=>{
        const row=reports[idx];
        return <article key={i} className="min-w-0 border border-rule rounded-xl p-4 space-y-4 bg-paper-light">
          <label className="block">Report {i+1}
            <select value={idx} className="input mt-2" onChange={e=>(i?setAfter:setBefore)(Number(e.target.value))}>
              {reports.map((r,j)=><option key={r.id} value={j} disabled={j===(i?before:after)}>{r.time} · {r.video?"Video":"Photo"}</option>)}
            </select>
          </label>
          {row.frames.length>0 && <div className={row.video?"grid grid-cols-2 gap-2":""}>
            {row.frames.map((url,n)=><figure key={n}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img alt={"Observation "+(i+1)+", frame "+(n+1)} src={url} className="w-full max-h-56 object-contain" loading="lazy"/>
              {row.video && <figcaption className="text-xs">Frame {n+1}</figcaption>}
            </figure>)}
          </div>}
          {row.context && <p className="text-sm break-words">Context: {row.context}</p>}
          <ul className="list-disc pl-4 text-sm space-y-2">{row.markers.map((m,j)=><li key={j}>{m}</li>)}</ul>
          {!!row.hidden.length && <p className="text-sm text-slate">Not visible: {row.hidden.join(", ")}</p>}
          <a className="underline" href={"/analysis/"+row.id}>Read report</a>
        </article>;
      })}
    </div>
  </section>;
}
