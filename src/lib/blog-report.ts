import { createHash } from "node:crypto";

// Pin the verified owner identity, not a mutable email or user metadata.
const OWNER = "cc6fe532ca2343292f179a0dcf3138a59b1a36da77ee3b9147c1ee1599e2e9be";
export function canReadBlog(user: { id: string; email_confirmed_at?: string } | null) {
  return !!user?.email_confirmed_at && createHash("sha256").update(user.id).digest("hex") === OWNER;
}

type Article = { slug:string; title:string; subject:string };
type Totals = {article_slug:string} & Record<`${"clicks"|"signups"|"paid"}${""|"7"|"30"}`,number>;

export function reportRows(articles: Article[], totals: Totals[], period: ""|"7"|"30") {
  const map = new Map(totals.map(row=>[row.article_slug,row]));
  return articles.map(article=>{
    const row=map.get(article.slug);
    const clicks=row?.[`clicks${period}`] ?? 0;
    const signups=row?.[`signups${period}`] ?? 0;
    const paid=row?.[`paid${period}`] ?? 0;
    return {...article,clicks,signups,paid};
  });
}
