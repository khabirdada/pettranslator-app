// Never redirect to an arbitrary URL received from email or a query string.
export function destination(next: string | null, tier?: string | null, interval?: string | null) {
  if (next === "/dashboard/blog-conversions") return next;
  if (tier === "premium" || tier === "pro") {
    return "/pricing?intent=" + tier + "&interval=" + (interval === "monthly" ? "monthly" : "annual");
  }
  if (next && /^\/(?:analyze|save-preview|dashboard|account|pets|perks|pricing|(?:analysis|journal|passport)\/[a-f0-9-]{36}|pricing\?intent=(premium|pro)&interval=(monthly|annual))$/.test(next)) return next;
  return "/dashboard";
}
