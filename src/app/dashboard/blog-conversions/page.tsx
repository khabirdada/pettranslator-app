import { notFound } from "next/navigation";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { canReadBlog, reportRows } from "@/lib/blog-report";
import inventory from "@/lib/blog-articles.json";
import Report from "./Report";

export const metadata = { title: "Blog conversions", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function BlogConversions({searchParams}: { searchParams: Promise<{days?:string}> }) {
  const client = await createClient();
  const {data:{user},error:authError} = await client.auth.getUser();
  if (authError || !canReadBlog(user)) notFound();

  const {days} = await searchParams;
  const period = days==="7" || days==="30" ? days : "";
  const {data,error} = await createServiceClient().from("blog_conversion_totals").select("*");
  if (error || !data) return <main className="mx-auto max-w-xl py-16 px-5">
    <h1>Blog conversions unavailable</h1>
    <p>We couldn’t read the totals. <a className="underline" href="/dashboard/blog-conversions">Try again</a></p>
  </main>;
  return <Report rows={reportRows(inventory,data,period)} period={period} updated={new Date().toISOString().slice(0,16).replace("T"," ")}/>;
}
