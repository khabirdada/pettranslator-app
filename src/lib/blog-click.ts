export const CLICK_COOKIE = "__Host-pt_blog";
export const WINDOW_SECONDS = 30 * 86400;

export function optedOut(headers: Headers) {
  return headers.get("sec-gpc") === "1" || headers.get("dnt") === "1";
}

export function isBlogVisit(headers: Headers) {
  return !optedOut(headers) &&
    headers.get("sec-fetch-site") === "same-site" &&
    headers.get("sec-fetch-mode") === "navigate" &&
    headers.get("sec-fetch-dest") === "document" &&
    headers.get("sec-fetch-user") !== "?0" &&
    !headers.has("purpose") && !headers.has("sec-purpose") &&
    !/bot|crawler|spider|preview/i.test(headers.get("user-agent") ?? "");
}

type Account = { id: string; created_at: string; email_confirmed_at?: string };

export function signupWindow(user: Account, id: string) {
  if (!user.email_confirmed_at || !/^[a-f0-9-]{36}$/.test(id)) return null;
  const created = Date.parse(user.created_at);
  if (!Number.isFinite(created) || Date.now() - created > WINDOW_SECONDS * 1000) return null;
  return { earliest: new Date(created - WINDOW_SECONDS * 1000).toISOString(), latest: user.created_at };
}
