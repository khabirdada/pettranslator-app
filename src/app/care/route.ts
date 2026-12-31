import {randomBytes} from "node:crypto";
import {cardSchema,digest} from "@/lib/passport";
import {createServiceClient} from "@/lib/supabase/server";

const headers={"Cache-Control":"private, no-store","Referrer-Policy":"no-referrer","X-Robots-Tag":"noindex, nofollow, noarchive"};
// Keep bearer links out of request URLs, analytics and referrers. This page
// deliberately bypasses the marketing/app layout and all third-party scripts.
export async function GET() {
  const nonce=randomBytes(18).toString("base64");
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Pet behavior passport | PetTranslator</title>
  <style nonce="${nonce}">body{background:#faf7ef;color:#232721;font:17px/1.55 system-ui;margin:0}main{max-width:32rem;margin:6vh auto;padding:1.6rem;overflow-wrap:anywhere}
  h1{font:normal 2.7rem/1.1 Georgia,serif}small{color:#8e422d}dt{font-weight:600;border-top:1px solid #ded7c8;padding-top:1rem}dd{margin:.2rem 0 1rem}</style>
  </head><body><main><small>PetTranslator.ai · Behavior passport</small>
  <h1 id="heading">Opening passport…</h1><p id="message" role="status">JavaScript is required to view this card.</p><dl></dl>
  <script nonce="${nonce}">
  const token=location.hash.slice(1);
  history.replaceState(null,"","/care");
  const heading=document.querySelector("h1"),message=document.querySelector("p"),list=document.querySelector("dl");
  message.textContent="";
  function unavailable(){heading.textContent="Passport unavailable";list.replaceChildren();message.textContent="The link may have expired or been revoked. Ask the owner for a fresh link."}
  async function read(){
    if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return unavailable();
    try{
      const response=await fetch("/care",{method:"POST",credentials:"omit",headers:{"Content-Type":"application/json"},body:JSON.stringify({token})});
      if(!response.ok) return unavailable();
      const card=await response.json();
      heading.textContent="Meet "+card.display_name;
      message.textContent="Shared by the owner. Keep these instructions private.";
      list.replaceChildren();
      for(const [key,label] of Object.entries({greeting:"How to greet me",pause:"When I need space",settle:"What helps me settle",avoid:"Please avoid"})){
        if(!card[key]) continue;
        const title=document.createElement("dt"),tip=document.createElement("dd");
        title.textContent=label;tip.textContent=card[key];list.append(title,tip);
      }
    }catch{unavailable()}
  }
  read();
  window.addEventListener("pageshow",event=>{if(event.persisted)read()});
  </script></main></body></html>`,{headers:{...headers,"Content-Type":"text/html; charset=utf-8",
    "Content-Security-Policy":`default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'`}});
}

export async function POST(req:Request) {
  const unavailable=()=>new Response(null,{status:404,headers});
  if(req.headers.get("origin")!==new URL(req.url).origin || Number(req.headers.get("content-length"))>256) return unavailable();
  const body=await req.json().catch(()=>null);
  if(typeof body?.token!=="string" || !/^[A-Za-z0-9_-]{43}$/.test(body.token)) return unavailable();
  const {data}=await createServiceClient().from("behavior_passports")
    .select("display_name,greeting,pause,settle,avoid").eq("share_digest",digest(body.token))
    .gt("expires_at",new Date().toISOString()).maybeSingle();
  const card=cardSchema.safeParse(data);
  return card.success ? Response.json(card.data,{headers}) : unavailable();
}
