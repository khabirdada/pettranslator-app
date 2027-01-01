import Head from "next/head";
import type {GetServerSideProps} from "next";
import {useEffect,useRef,useState} from "react";
import PassportCard from "@/components/PassportCard";
import type {ComponentProps} from "react";

export const getServerSideProps:GetServerSideProps=async ({res})=>{
  res.setHeader("Cache-Control","private, no-store");
  res.setHeader("Referrer-Policy","no-referrer");
  res.setHeader("X-Robots-Tag","noindex, nofollow, noarchive");
  const dev=process.env.NODE_ENV==="development";
  res.setHeader("Content-Security-Policy",[
    "default-src 'none'", "script-src 'self'"+(dev?" 'unsafe-eval'":""),
    "style-src 'self'"+(dev?" 'unsafe-inline'":""),"connect-src 'self'",
    "img-src data:", "font-src 'self'", "frame-ancestors 'none'", "base-uri 'none'"
  ].join("; "));
  return {props:{}};
};

type SharedCard=Pick<ComponentProps<typeof PassportCard>,"card"|"species"|"photoUrl">&{expires:string};

export default function Caregiver() {
  const token=useRef("");
  const [passport,setPassport]=useState<SharedCard|null>();
  useEffect(()=>{
    let active:AbortController|undefined;
    let expiry:ReturnType<typeof setTimeout>;
    function hide(){
      active?.abort();
      clearTimeout(expiry);
      setPassport(undefined);
    }
    async function read(){
      hide();
      if(location.hash) {
        token.current=location.hash.slice(1);
        history.replaceState(history.state,"","/care");
      }
      if(!/^[A-Za-z0-9_-]{43}$/.test(token.current)) return setPassport(null);
      active=new AbortController();
      const {signal}=active;
      try {
        const response=await fetch("/api/care",{method:"POST",credentials:"omit",cache:"no-store",signal,
          headers:{"Content-Type":"application/json"},body:JSON.stringify({token:token.current})});
        if(!response.ok) throw Error();
        const data:SharedCard=await response.json();
        if(signal.aborted) return;
        setPassport(data);
        expiry=setTimeout(()=>setPassport(null),Math.max(0,Date.parse(data.expires)-Date.now()));
      } catch {
        if(!signal.aborted) setPassport(null);
      }
    }
    function restore(event:PageTransitionEvent){if(event.persisted) void read();}
    void read();
    window.addEventListener("hashchange",read);
    window.addEventListener("pagehide",hide);
    window.addEventListener("pageshow",restore);
    return ()=>{
      active?.abort();
      clearTimeout(expiry);
      window.removeEventListener("hashchange",read);
      window.removeEventListener("pagehide",hide);
      window.removeEventListener("pageshow",restore);
    };
  },[]);
  return <main className="pc-page font-sans" lang="en">
    <Head><title>Pet behavior passport | PetTranslator.ai</title></Head>
    {passport ? <>
      <PassportCard card={passport.card} species={passport.species} photoUrl={passport.photoUrl}/>
      <div className="flex flex-wrap items-center justify-between gap-4 mt-5 print:hidden">
        <p className="text-sm text-slate">Shared by the owner. Please keep this passport private.</p>
        <button className="btn" onClick={()=>window.print()}>Print passport</button>
      </div>
    </> : passport===null ? <div role="alert">
      <h1>Passport unavailable</h1>
      <p>This link may have expired or been revoked. Ask the owner for a new one.</p>
    </div> : <p role="status">Opening passport…</p>}
    <noscript>JavaScript is required to view this card.</noscript>
  </main>;
}
