import type { AppProps } from "next/app";
import "@/app/globals.css";
import "@/components/passport-card.css";
import {fontVariables} from "@/lib/fonts";

// Separate from the signed-in app shell: bearer links never load analytics.
export default function CareShell({Component,pageProps}:AppProps) {
  return <div className={fontVariables}><Component {...pageProps}/></div>;
}
