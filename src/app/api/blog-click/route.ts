import { NextResponse, type NextRequest } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { CLICK_COOKIE, WINDOW_SECONDS, isBlogVisit, optedOut, exposure } from "@/lib/blog-click";
import inventory from "@/lib/blog-articles.json";

const articles = new Set(inventory.map(row => row.slug));

export async function GET(request: NextRequest) {
  const response = NextResponse.redirect(new URL("/analyze", request.nextUrl.origin), 303);
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("X-Robots-Tag", "noindex");
  const slug = request.nextUrl.searchParams.get("article");
  if (optedOut(request.headers)) response.cookies.delete({ name: CLICK_COOKIE, secure: true, path: "/" });
  if (request.method !== "GET" || !slug || !articles.has(slug) || !isBlogVisit(request.headers)) return response;
  // An unavailable analytics store must never block a reader or preserve an older source.
  let id = "";
  try {
    const { data, error } = await createServiceClient().from("blog_sticky_clicks")
      .insert({article_slug: slug,...exposure(request.nextUrl.searchParams)}).select("id").abortSignal(AbortSignal.timeout(2000)).single();
    if (error) throw error;
    id = data.id;
  } catch { console.warn("blog_click_unavailable"); }
  response.cookies.set(CLICK_COOKIE, id, {
    path: "/", secure: true, httpOnly: true, sameSite: "lax", maxAge: id ? WINDOW_SECONDS : 0,
  });
  return response;
}
