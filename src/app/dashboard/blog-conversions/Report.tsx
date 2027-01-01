"use client";

import { useState } from "react";
import type { Counts, reportRows } from "@/lib/blog-report";

const rate = (n:number,d:number) => d ? (100*n/d).toFixed(1)+"%" : "—";
const names = {views:"Views",ctr:"Sticky CTR",clicks:"Clicks",signups:"Signups",analyzed:"Analyzed",checkouts:"Checkout",abandoned:"Abandoned",paid:"Paid"};
type Metric = keyof typeof names;
const metrics = Object.keys(names) as Metric[];
const score = (r:Counts,k:Metric) => k==="ctr" ? (r.views?r.clicked_views/r.views:-1) : r[k];
function stats(r:Counts) {
  return [r.views,rate(r.clicked_views,r.views),r.clicks,r.signups,r.analyzed,r.checkouts,r.abandoned,r.paid];
}
function Numbers({row}:{row:Counts}) {
  return <>{stats(row).map((v,i)=><div key={i} className="lg:text-right">
    <span className="block text-xs text-slate lg:sr-only">{names[metrics[i]]}</span>{v}
  </div>)}</>;
}
const layout="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-[3fr_repeat(8,1fr)] gap-2 items-center px-2 py-4 tabular-nums";
function Head({title}:{title:string}){
  return <div className={layout+" hidden lg:grid text-xs text-right text-slate"}>
    <span className="text-left">{title}</span>{Object.values(names).map(n=><span key={n}>{n}</span>)}
  </div>;
}
function total(rows:Counts[]):Counts{
  const result={views:0,clicked_views:0,clicks:0,signups:0,analyzed:0,checkouts:0,abandoned:0,paid:0};
  for(const row of rows) for(const k of Object.keys(result) as (keyof Counts)[]) result[k]+=row[k];
  return result;
}

export default function Report({rows,period,updated}:{
  rows:ReturnType<typeof reportRows>; period:string; updated:string;
}) {
  const [query,setQuery] = useState("");
  const [pet,setPet] = useState("");
  const [sort,setSort] = useState<Metric>("clicks");
  const [arm,setArm]=useState<""|"a"|"b">("");
  const filtered = rows.filter(r=>(!pet||r.subject===pet) &&
    (r.title+" "+r.slug).toLowerCase().includes(query.trim().toLowerCase()))
  const matching=filtered.map(row=>arm?{...row,...row[arm]}:row)
    .sort((a,b)=>score(b,sort)-score(a,sort) || b.clicks-a.clicks || a.title.localeCompare(b.title));
  const {views,clicked_views,clicks,signups,analyzed,checkouts,abandoned,paid}=total(matching);
  const a=total(filtered.map(r=>r.a)), b=total(filtered.map(r=>r.b));
  return <main className="mx-auto max-w-6xl px-4 py-10 sm:px-8 sm:py-16">
    <div className="flex justify-between gap-3 flex-wrap mb-6 text-sm text-slate">
      <a href="/dashboard" className="underline">← Dashboard</a>
      <span>Updated {updated} UTC · <a className="underline" href={period?"?days="+period:"?"}>Refresh</a></span>
    </div>
    <h1>Blog <em className="text-terra break-words">conversions</em></h1>
    <p className="mt-3 max-w-3xl text-slate">Each verified signup goes to the last sticky button clicked in the same browser within 30 days before signup. Later payments stay with that article.</p>
    <nav className="my-6 flex flex-wrap gap-2 text-sm" aria-label="View and click dates">
      {[["","Since launch"],["30","Last 30 days"],["7","Last 7 days"]].map(([d,label])=>
        <a key={d} href={d?"?days="+d:"/dashboard/blog-conversions"} aria-current={d===period?"page":undefined}
          className={"px-4 py-3 rounded-full border border-rule "+(d===period?"bg-ink text-paper":"bg-paper-light")}>{label}</a>)}
    </nav>
    <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 tabular-nums" aria-label="Filtered results" aria-live="polite">
      {[
        ["Article views",views,matching.length+" articles"],
        ["Sticky CTR",rate(clicked_views,views),clicked_views+" views with a click"],
        ["Sticky clicks",clicks,"Includes repeat clicks"],
        ["Verified signups",signups,clicks?rate(signups,clicks)+" of clicks":"No clicks yet"],
        ["First analysis",analyzed,rate(analyzed,signups)+" of signups"],
        ["Started checkout",checkouts,rate(checkouts,signups)+" of signups"],
        ["Abandoned",abandoned,rate(abandoned,checkouts)+" of checkouts"],
        ["Paid subscribers",paid,signups?rate(paid,signups)+" of signups":"No signups yet"]
      ].map(([label,n,note])=><div key={label} className="rounded-2xl border border-rule bg-paper-light p-5 grid grid-cols-[1fr_auto] sm:block">
        <span className="text-sm font-semibold">{label}</span>
        <strong className="text-3xl row-span-2 sm:block sm:my-3 sm:text-5xl">{n.toLocaleString("en-US")}</strong>
        <span className="text-sm text-slate">{note}</span>
      </div>)}
    </section>
    <div className="mt-9 mb-4 grid gap-3 items-center sm:grid-cols-2 lg:grid-cols-[1fr_9rem_11rem_14rem]">
      <input className="input min-w-0 flex-auto" type="search" aria-label="Search articles" placeholder="Search articles" value={query} onChange={e=>setQuery(e.target.value)}/>
      <select className="input capitalize" aria-label="Pet" value={pet} onChange={e=>setPet(e.target.value)}>
        <option value="">All pets</option>
        {[...new Set(rows.map(r=>r.subject))].sort().map(p=><option key={p} value={p}>{p}</option>)}
      </select>
      <select className="input" aria-label="Button version" value={arm} onChange={e=>setArm(e.target.value as typeof arm)}>
        <option value="">All versions</option><option value="a">A · Analyze</option><option value="b">B · Check cues</option>
      </select>
      <select className="input" aria-label="Sort articles by" value={sort} onChange={e=>setSort(e.target.value as Metric)}>
        {metrics.map(m=><option key={m} value={m}>Sort: {names[m]}</option>)}
      </select>
    </div>
    {a.views+b.views>0 && <section className="rounded-xl bg-paper-light border border-rule p-4 mb-6">
      <h2 className="text-2xl">Sticky button test</h2>
      <p className="text-sm text-slate">Both versions for the selected articles. Earlier clicks aren’t in this comparison.</p>
      <Head title="Version"/>
      {[a,b].map((r,i)=><div className={layout+" border-t border-rule"} key={i}>
        <strong className="col-span-full lg:col-span-1">{i?"B · Check my pet’s cues":"A · Analyze my pet"}</strong>
        <Numbers row={r}/>
      </div>)}
    </section>}
    <details className="text-sm text-slate mb-4 space-y-2">
      <summary className="cursor-pointer underline">How to read these numbers</summary>
      <p>Dates filter views and clicks, not when someone later signs up or pays. CTR is the share of recorded views with a sticky click. Older clicks without a view count toward clicks only, not CTR. A dash means there’s no denominator.</p>
      <p>After signup, each account counts once per milestone, in any order. Analyzed means a completed member analysis, not a guest preview. Abandoned means all tracked subscription sessions expired unpaid. Open sessions don’t count as abandoned.</p>
      <p>Paid means a paid Stripe subscription checkout. It excludes free access, renewals and PDF orders. It isn’t a count of currently active subscriptions.</p>
    </details>
    {!matching.length && <p>No articles match these filters.</p>}
    <Head title="Article"/>
    <ul className="border-y border-rule divide-y divide-rule">
      {matching.map(r=><li key={r.slug} className={layout}>
        <div className="col-span-full lg:col-span-1">
          <a className="underline underline-offset-4 decoration-rule hover:decoration-current"
            href={"https://pettranslator.ai/blog/"+r.slug} target="_blank" rel="noopener noreferrer">{r.title}</a>
          {!!r.clicks && <p className="text-xs text-slate mt-2">{rate(r.signups,r.clicks)} signed up per click · {rate(r.paid,r.signups)} paid per signup</p>}
        </div>
        <Numbers row={r}/>
      </li>)}
    </ul>
  </main>;
}
