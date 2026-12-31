import { QRCodeSVG } from "qrcode.react";
import Image from "next/image";
import { useState } from "react";

export const fields = {
  greeting: "How to greet me",
  pause: "When I need space",
  settle: "What helps me settle",
  avoid: "Please avoid",
};
type Cue = keyof typeof fields;
type Details = Record<Cue, string> & { display_name: string };

function Paw() {
  return <svg aria-hidden="true" viewBox="0 0 32 32" width="25" height="25" fill="currentColor">
    <ellipse cx="5" cy="13" rx="3.3" ry="4.6" transform="rotate(-25 5 13)"/>
    <ellipse cx="12" cy="7" rx="3.5" ry="4.8" transform="rotate(-10 12 7)"/>
    <ellipse cx="21" cy="7" rx="3.5" ry="4.8" transform="rotate(10 21 7)"/>
    <ellipse cx="27" cy="14" rx="3.2" ry="4.6" transform="rotate(26 27 14)"/>
    <path d="M6 24c0-4 6-10 10-10s10 6 10 10c0 7-7 4-10 4S6 31 6 24"/>
  </svg>;
}

function Portrait({cat,photoUrl,name}:{cat:boolean;photoUrl?:string|null;name:string}) {
  const [failed, setFailed] = useState(false);
  if (photoUrl && !failed) {
    return <div className="pc-art pc-photo">
      <Image src={photoUrl} alt={name} width={512} height={512} unoptimized
        loading="eager" referrerPolicy="no-referrer" onError={()=>setFailed(true)} />
      <span aria-hidden="true"><Paw/></span>
    </div>;
  }
  return <svg className="pc-art" viewBox="0 0 260 208" aria-hidden="true">
    <circle cx="134" cy="124" r="105" fill="#ffcf89"/>
    <circle cx="134" cy="124" r="98" fill="none" stroke="#fff4d8" strokeDasharray="2 5" strokeWidth="2"/>
    <g fill="#b55230">
      <path d="M38 37q0 13 11 14-11 1-11 14-1-13-11-14 10-1 11-14M222 18q1 9 8 10-7 1-8 10-1-9-8-10 7-1 8-10"/>
      <path d="M227 80c-17-9-7-20-1-13 3-11 17-5 1 13" transform="rotate(15 227 80)"/>
    </g>
    <g fill="none" stroke="#326958" strokeWidth="2.8" strokeLinecap="round">
      <path d="M14 111l12 6m-17 7 12 2m217-16-8 7m16 3-12 5"/>
    </g>
    <g stroke="#422e26" strokeWidth="3.1" strokeLinecap="round" strokeLinejoin="round">
      <path fill={cat?"#dd8350":"#ea9b42"} d="M61 216q5-54 44-72h61q35 14 43 72"/>
      <path fill="#fff4d8" stroke="none" d="M91 211q1-38 32-53l38 3q20 23 17 50"/>
      <path fill="#267763" d="M81 142l27 6 74-5 1 19-43 40q-5 4-10-1l-40-34-28 10 6-17-13-10q16-7 28 1z"/>
      <path d="M91 153q-12 3-4 15m3-5-12-3" fill="none"/>
      <path d="M113 177l22 18 24-21" fill="none" stroke="#99d8bd" strokeWidth="2"/>
      <path fill="#ffe4a0" stroke="none" d="M135 187c-14-9-4-15 0-9 4-6 14 0 0 9"/>
      {cat ? <g transform="rotate(-6 130 100)">
        <path fill="#e48b50" d="M66 92Q55 49 65 17q27 7 51 31 16-3 36 1 22-24 48-26 6 31-3 66 22 73-62 75-86-2-69-72z"/>
        <path fill="#f9b1a0" stroke="none" d="M76 73q-7-19-4-42l30 23zm95-17 23-21-4 40z"/>
        <path fill="#ac4e29" stroke="none" d="M111 51q4 25 10 24l-2-25zm15-2q5 40 10 31l3-31zm19 1q-4 22 0 25l10-24z"/>
        <path fill="#fff3d9" stroke="none" d="M87 128Q91 109 123 113l11-22 9 22q35-2 39 17-9 32-48 32-39-1-47-34"/>
        <path d="M89 99q10-12 21 0m46 0q11-12 22 0m-57 31q6 8 13 0 7 8 13 0" fill="none"/>
        <path d="M128 119h12l-6 7z" fill="#b65c51"/>
        <path fill="none" strokeWidth="2" d="M100 120l-48-6m47 16-45 7m115-18 46-6m-46 17 46 8"/>
      </g> : <g transform="rotate(-7 130 97)">
        <path fill="#c26b2a" d="M95 49Q68 37 46 86q-22 52 10 59 15 3 31-27m84-66q31-14 48 44 16 47-14 49-22 0-27-34"/>
        <path fill="none" stroke="#854223" strokeWidth="2.5" d="M52 118q2-16 14-36m134 3q10 18 9 34"/>
        <path fill="#efa448" d="M72 98Q68 51 103 40l-6-7q9-3 20 0l-2-9q12 1 21 10 35-1 48 28 8 16 6 39l8 18-6-1q-2 26-30 39-31 14-62 2-28-11-31-40l-7 2z"/>
        <path fill="#ffdda1" stroke="none" d="M117 42q13-8 22 2l-2 26q-1 21 22 34l-57 4q27-23 22-43z"/>
        <path fill="#79392a" d="M107 127q6 31 25 31 22 0 26-32"/>
        <path fill="#ef8c80" d="M118 139q13-5 27 0v9q0 17-13 17-14-1-14-17z"/>
        <path d="M132 141v9" stroke="#ae5147" strokeWidth="2"/>
        <path fill="#fff2d8" stroke="none" d="M91 120q0-16 24-25 14-9 32-1 23 7 24 25 1 23-24 21l-16-8q-32 20-40-12"/>
        <path d="M104 124q4 19 27 6 22 14 28-5m-28 5v-13" fill="none"/>
        <path fill="#322821" d="M118 106c0-8 26-8 26 0 0 5-9 12-13 12s-13-7-13-12"/>
        <path stroke="#ac9181" strokeWidth="2" d="M123 105l5-1"/>
        {[97,164].map(x=><g key={x} transform={`translate(${x} 88)`}>
          <ellipse rx="6" ry="8" fill="#362a22" stroke="none"/>
          <circle cx="-1.5" cy="-3" r="2" fill="white" stroke="none"/>
          <path d="M-8-16q6-6 13-3" stroke="#88451e" fill="none"/>
          <ellipse cy="16" rx="8" ry="4" fill="#e98452" stroke="none"/>
        </g>)}
        <path d="M111 112h.1m5 6h.1m33-6h.1m-4 6h.1" stroke="#a16949"/>
      </g>}
    </g>
  </svg>;
}

function CueIcon({cue}:{cue:Cue}) {
  return <svg aria-hidden="true" width="28" height="28" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    {cue==="greeting" && <path d="M7 16 5 9q0-3 3-2l4 8-3-10q1-3 4-1l3 10-1-10q2-3 4 0l1 11 2-7q2-2 3 1l-1 11q-1 8-10 9-6 0-10-7l-2-4q1-3 4-1l5 4q0-5 6-5M25 2q5 2 5 8M3 25q1 3 5 5"/>}
    {cue==="pause" && <path d="M12 16H3l5-5m-5 5 5 5m12-5h9l-5-5m5 5-5 5M16 5v4m0 5v4m0 5v4"/>}
    {cue==="settle" && <path d="M16 4a12 12 0 1 0 12 15A11 11 0 0 1 16 4ZM24 3q0 5 5 6-5 0-5 5 0-5-5-5 5-1 5-6Z"/>}
    {cue==="avoid" && <><circle cx="16" cy="16" r="12"/><path d="m8 8 16 16"/></>}
  </svg>;
}

export default function PassportCard({card,species,photoUrl,url,expires}:{
  card:Details; species:string; photoUrl?:string|null; url?:string; expires?:string|null;
}) {
  const length = Array.from(card.display_name).length;
  const nameSize = length > 8 ? "pc-long" : length > 5 ? "pc-medium" : "";
  return <article className="pc-sheet">
    <div className="pc-brand">
      <span><Paw/>PetTranslator.ai</span>
      <span className="pc-label">Behavior passport</span>
    </div>
    <header className="pc-hero">
      <h1 className={nameSize}><i>Meet </i>{card.display_name}</h1>
      <Portrait key={photoUrl} cat={species==="cat"} photoUrl={photoUrl} name={card.display_name}/>
    </header>
    <div className="pc-notes">
      {(Object.keys(fields) as Cue[]).map(key=>card[key] && <section key={key} className={"pc-cue pc-"+key}>
        <div className="pc-symbol"><CueIcon cue={key}/></div>
        <div><h2>{fields[key]}</h2><p>{card[key]}</p></div>
      </section>)}
    </div>
    <footer className="pc-foot">
      {url && expires ? <>
        <QRCodeSVG value={url} size={112} marginSize={4} title="Scan to view this passport"/>
        <div><strong>Scan to open this passport</strong><p>Link expires {new Date(expires).toUTCString()}</p></div>
      </> : <><Paw/><span>Care notes from my owner</span></>}
    </footer>
  </article>;
}
