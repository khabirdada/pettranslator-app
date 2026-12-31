// Stripe monthly plans use the exact invoice window. Annual plans use
// UTC anniversaries of the original day, clamped only for shorter months.
export function allowanceWindow(start?: string | null, end?: string | null, now = new Date()) {
  let anchor = new Date(start ?? "");
  const expiry = Date.parse(end ?? "");
  const current = now.getTime();
  if (!Number.isFinite(anchor.getTime()) || anchor > now) {
    anchor = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  }
  const month = (n: number) => {
    const date = new Date(anchor);
    date.setUTCMonth(anchor.getUTCMonth() + n + 1, 0);
    date.setUTCDate(Math.min(anchor.getUTCDate(), date.getUTCDate()));
    return date.getTime();
  };
  const exact = expiry > current && expiry - anchor.getTime() <= 31 * 86400000;
  let offset = 12 * (now.getUTCFullYear() - anchor.getUTCFullYear()) + now.getUTCMonth() - anchor.getUTCMonth();
  if (month(offset) > current) offset--;
  const from = exact ? anchor.getTime() : month(offset);
  const to = exact ? expiry : Math.min(month(offset + 1), expiry > current ? expiry : Infinity);
  return { start: new Date(from).toISOString(), end: new Date(to).toISOString() };
}
