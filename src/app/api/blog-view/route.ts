import type { NextRequest } from "next/server";
import inventory from "@/lib/blog-articles.json";
import { exposure, optedOut } from "@/lib/blog-click";
import { createServiceClient } from "@/lib/supabase/server";

const slugs=new Set(inventory.map(a=>a.slug));
const origins=new Set(["https://pettranslator.ai","https://www.pettranslator.ai"]);

export async function POST(request:NextRequest) {
  const params=request.nextUrl.searchParams;
  const article_slug=params.get("article");
  const view=exposure(params);
  if (!origins.has(request.headers.get("origin") ?? "") || !article_slug || !slugs.has(article_slug) ||
      !view || optedOut(request.headers) || /bot|crawler|spider|preview/i.test(request.headers.get("user-agent") ?? "")) {
    return new Response(null,{status:204});
  }
  try {
    const {error}=await createServiceClient().from("blog_article_views")
      .upsert({id:view.view_id,article_slug,variant:view.variant},{onConflict:"id",ignoreDuplicates:true})
      .abortSignal(AbortSignal.timeout(2000));
    if(error) throw error;
    return new Response(null,{status:204});
  } catch {
    console.warn("blog_view_unavailable");
    return new Response(null,{status:503});
  }
}
