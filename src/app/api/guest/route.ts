import { NextRequest, NextResponse } from "next/server";
import { createHmac } from "node:crypto";
import { createServiceClient } from "@/lib/supabase/server";
import { ticket } from "@/lib/preview";
import { analyzeImage } from "@/lib/ai/analyze";

export const maxDuration = 60;
const fail = (status: number) => NextResponse.json({error:"preview_unavailable"},{status});

export async function POST(req: NextRequest) {
  if (req.headers.get("origin") !== req.nextUrl.origin) return fail(403);
  const limit = 2500000;
  if (req.headers.get("content-type") !== "image/jpeg" || !req.body) return fail(415);
  if (Number(req.headers.get("content-length")) > limit) return fail(413);
  if (req.cookies.has("pt_preview")) return fail(429);
  const reader = req.body.getReader();
  const buffers: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const {done,value} = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) { await reader.cancel(); return fail(413); }
    buffers.push(value);
  }
  const photo = Buffer.concat(buffers);
  if (size < 100 || photo[0]!==255 || photo[1]!==216 || photo[2]!==255 || photo.at(-2)!==255 || photo.at(-1)!==217) return fail(400);
  const address = req.headers.get("x-real-ip") || req.headers.get("x-vercel-forwarded-for");
  const key = process.env.CRON_SECRET;
  if (!key || !address) return fail(503);
  const fingerprint = createHmac("sha256", key).update("guest:"+address).digest("hex");
  const db = createServiceClient();
  const {data:allowed,error} = await db.rpc("reserve_guest_photo",{fingerprint});
  if (error) return fail(503);
  if (!allowed) return fail(429);
  const result = await analyzeImage({imageUrls:["data:image/jpeg;base64,"+photo.toString("base64")]});
  if (!result.ok) return fail(502);
  const response = NextResponse.json({output:result.output,transfer:result.output.result_type==="analysis" ? ticket(result,key) : null},{headers:{"Cache-Control":"private, no-store"}});
  response.cookies.set("pt_preview","1",{httpOnly:true,sameSite:"lax",secure:true,path:"/",maxAge:31536000});
  return response;
}
