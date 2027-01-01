// Session-refresh helper used by the root proxy.ts (formerly middleware.ts in
// Next.js < 16). Runs on every navigation, refreshes the access token in
// cookies, and gates protected routes.
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { CLICK_COOKIE, optedOut, signupWindow } from "@/lib/blog-click";
import { createServiceClient } from "./server";

const PROTECTED_PREFIXES = ["/dashboard", "/analysis/", "/perks", "/account"];

export async function refreshSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // IMPORTANT: this call MUST stay between createServerClient and the protected-
  // route check. It refreshes the access token so downstream server components
  // see a valid session.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  const isProtected = PROTECTED_PREFIXES.some((p) => path.startsWith(p));

  if (isProtected && !user) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("next", path);
    return NextResponse.redirect(loginUrl);
  }

  // Both PKCE and implicit sign-in make an authenticated request after verification.
  const click = request.cookies.get(CLICK_COOKIE)?.value;
  if (click && path !== "/api/blog-click" && (user?.email_confirmed_at || optedOut(request.headers))) {
    const range = user && signupWindow(user, click);
    if (user && range && !optedOut(request.headers)) {
      try {
        const { error } = await createServiceClient().from("blog_sticky_clicks")
          .update({user_id: user.id, signup_at: user.created_at})
          .eq("id", click).is("signup_at", null)
          .gte("clicked_at", range.earliest).lte("clicked_at", range.latest)
          .abortSignal(AbortSignal.timeout(1500));
        // A transient failure can be retried on the next request. The unique
        // account constraint prevents double counting across concurrent requests.
        if (error && error.code !== "23505") return response;
      } catch { return response; }
    }
    response.cookies.delete({ name: CLICK_COOKIE, path: "/", secure: true });
  }
  return response;
}
