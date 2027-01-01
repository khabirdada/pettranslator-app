"use client";

import { useState } from "react";
import type { reportRows } from "@/lib/blog-report";

const rate = (n:number,d:number) => d ? (100*n/d).toFixed(1)+"%" : "—";
const names = {clicks:"Clicks",signups:"Signups",paid:"Paid"};
type Metric = keyof typeof names;
const metrics = Object.keys(names) as Metric[];

export default function Report({rows,period,updated}:{
  rows:ReturnType<typeof reportRows>; period:string; updated:string;
}) {
  const [query,setQuery] = useState("");
  const [pet,setPet] = useState("");
  const [sort,setSort] = useState<Metric>("clicks");
  const matching = rows.filter(r=>(!pet||r.subject===pet) &&
    (r.title+" "+r.slug).toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a,b)=>b[sort]-a[sort] || b.clicks-a.clicks || a.title.localeCompare(b.title));
  const [clicks,signups,paid] = metrics.map(k=>matching.reduce((n,r)=>n+r[k],0));
  return <main className="mx-auto max-w-6xl px-4 py-10 sm:px-8 sm:py-16">
    <div className="flex justify-between gap-3 flex-wrap mb-6 text-sm text-slate">
      <a href="/dashboard" className="underline">← Dashboard</a>
      <span>Updated {updated} UTC · <a className="underline" href={period?"?days="+period:"?"}>Refresh</a></span>
    </div>
    <h1>Blog <em className="text-terra">conversions</em></h1>
    <p className="mt-3 max-w-3xl text-slate">Each verified signup goes to the last sticky button clicked in the same browser within 30 days before signup. Later payments stay with that article.</p>
    <nav className="my-6 flex flex-wrap gap-2 text-sm" aria-label="Click date">
      {[["","Since launch"],["30","Last 30 days"],["7","Last 7 days"]].map(([d,label])=>
        <a key={d} href={d?"?days="+d:"/dashboard/blog-conversions"} aria-current={d===period?"page":undefined}
          className={"px-4 py-3 rounded-full border border-rule "+(d===period?"bg-ink text-paper":"bg-paper-light")}>{label}</a>)}
    </nav>
    <section className="grid gap-3 sm:grid-cols-3 tabular-nums" aria-label="Filtered results" aria-live="polite">
      {[
        ["Sticky clicks",clicks,matching.length+" articles"],
        ["Verified signups",signups,clicks?rate(signups,clicks)+" of clicks":"No clicks yet"],
        ["Paid subscribers",paid,signups?rate(paid,signups)+" of signups":"No signups yet"]
      ].map(([label,n,note])=><div key={label} className="rounded-2xl border border-rule bg-paper-light p-5 grid grid-cols-[1fr_auto] sm:block">
        <span className="text-sm font-semibold">{label}</span>
        <strong className="text-3xl row-span-2 sm:block sm:my-3 sm:text-5xl">{n.toLocaleString("en-US")}</strong>
        <span className="text-sm text-slate">{note}</span>
      </div>)}
    </section>
    <div className="mt-9 mb-4 grid gap-3 items-center md:grid-cols-[1fr_10rem_17rem]">
      <input className="input min-w-0 flex-auto" type="search" aria-label="Search articles" placeholder="Search articles" value={query} onChange={e=>setQuery(e.target.value)}/>
      <select className="input capitalize" aria-label="Pet" value={pet} onChange={e=>setPet(e.target.value)}>
        <option value="">All pets</option>
        {[...new Set(rows.map(r=>r.subject))].sort().map(p=><option key={p} value={p}>{p}</option>)}
      </select>
      <select className="input" aria-label="Sort articles by" value={sort} onChange={e=>setSort(e.target.value as Metric)}>
        {metrics.map(m=><option key={m} value={m}>Most {m==="paid"?"paid subscribers":m}</option>)}
      </select>
    </div>
    <p className="text-sm text-slate mb-4">Paid counts each account once after a paid Stripe subscription checkout. It excludes free access, renewals and PDF orders. A dash means there’s no rate yet.</p>
    {!matching.length && <p>No articles match these filters.</p>}
    <div className="hidden md:grid grid-cols-[2.6fr_repeat(5,1fr)] gap-3 text-right text-sm text-slate p-4">
      <span className="text-left">Article</span><span>Clicks</span><span>Signups</span><span>Paid</span><span>Signups / clicks</span><span>Paid / signups</span>
    </div>
    <ul className="border-y border-rule divide-y divide-rule tabular-nums">
      {matching.map(r=><li key={r.slug} className="grid grid-cols-3 md:grid-cols-[2.6fr_repeat(5,1fr)] gap-3 md:items-center px-1 md:px-4 py-5">
        <a className="col-span-full md:col-span-1 underline underline-offset-4 decoration-rule hover:decoration-current"
          href={"https://pettranslator.ai/blog/"+r.slug} target="_blank" rel="noopener noreferrer">{r.title}</a>
        {[r.clicks,r.signups,r.paid,rate(r.signups,r.clicks),rate(r.paid,r.signups)].map((v,i)=>
          <div key={i} className="md:text-right"><span className="block text-xs text-slate md:sr-only">{["Clicks","Signups","Paid","Signups / clicks","Paid / signups"][i]}</span>{v}</div>)}
      </li>)}
    </ul>
  </main>;
}
