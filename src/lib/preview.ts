import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { deflateRawSync, inflateRawSync } from "node:zlib";
import type { AnalyzeResponse } from "./ai/analyze";

type Preview = Omit<Extract<AnalyzeResponse,{ok:true}>,"ok"|"input_tokens"|"output_tokens"> & {id:string; issued:number};
export const lifetime = 30 * 60;
export const cookie = "pt_guest_result";

function sign(body:string, key:string) {
  return createHmac("sha256",key).update("pt-preview-v1:"+body).digest();
}

export function ticket(result:Extract<AnalyzeResponse,{ok:true}>, key:string, issued=Date.now()) {
  const {output,model,prompt_version,duration_ms,cost_usd} = result;
  const body = deflateRawSync(JSON.stringify({id:randomUUID(),issued,output,model,prompt_version,duration_ms,cost_usd})).toString("base64url");
  return body+"."+sign(body,key).toString("base64url");
}

export function readTicket(value:string, key:string, now=Date.now()):Preview|null {
  if (!key || value.length>12000) return null;
  const [body,signature,extra] = value.split(".");
  if (!body || !signature || extra!==undefined) return null;
  try {
    const mac = Buffer.from(signature,"base64url");
    if (mac.length!==32 || !timingSafeEqual(mac,sign(body,key))) return null;
    const data:Preview=JSON.parse(inflateRawSync(Buffer.from(body,"base64url"),{maxOutputLength:64000}).toString());
    if (!Number.isFinite(data.issued) || data.issued>now || now-data.issued>=lifetime*1000) return null;
    return data;
  } catch { return null; }
}
