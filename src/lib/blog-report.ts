import { createHash } from "node:crypto";

// Pin the verified owner identity, not a mutable email or user metadata.
const OWNER = "cc6fe532ca2343292f179a0dcf3138a59b1a36da77ee3b9147c1ee1599e2e9be";
export function canReadBlog(user: { id: string; email_confirmed_at?: string } | null) {
  return !!user?.email_confirmed_at && createHash("sha256").update(user.id).digest("hex") === OWNER;
}

type Article = { slug:string; title:string; subject:string };
export const metrics = ["views","clicked_views","clicks","signups","analyzed","checkouts","abandoned","paid"] as const;
export type Counts = Record<typeof metrics[number],number>;
type Bucket = Counts & {article_slug:string; variant:string};

export function reportRows(articles: Article[], totals: Bucket[]) {
  const sum=(rows:Bucket[])=>Object.fromEntries(metrics.map(k=>[k,rows.reduce((n,row)=>n+row[k],0)])) as Counts;
  return articles.map(article=>{
    const rows=totals.filter(row=>row.article_slug===article.slug);
    return {...article,...sum(rows),a:sum(rows.filter(r=>r.variant==="a")),b:sum(rows.filter(r=>r.variant==="b"))};
  });
}
