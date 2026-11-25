import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Runs before every app route:
 *  1. refreshes the Supabase session cookie (keeps people signed in),
 *  2. sends signed-out visitors to /login,
 *  3. keeps signed-in people away from /login.
 * Public routes: /login, /setup, /q/<token> (customer quote link), /print (signed links).
 * /api/* handlers check auth themselves and answer 401.
 */
const PUBLIC_PREFIXES = ["/login", "/setup", "/q/", "/print/"];

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
          if (headers) for (const [k, v] of Object.entries(headers)) response.headers.set(k, v);
        },
      },
    },
  );

  // Verifies the JWT (asymmetric keys: local verification, no network round trip).
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims?.sub);
  const path = request.nextUrl.pathname;
  const isPublic = PUBLIC_PREFIXES.some((p) => path === p.replace(/\/$/, "") || path.startsWith(p));

  // API routes answer 401 themselves instead of redirecting.
  if (!signedIn && !isPublic && !path.startsWith("/api/")) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = path === "/" ? "" : `?next=${encodeURIComponent(path + request.nextUrl.search)}`;
    return NextResponse.redirect(url);
  }
  if (signedIn && (path === "/login" || path === "/setup")) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = {
  matcher: [
    // Everything except static files and images.
    "/((?!_next/static|_next/image|favicon.ico|icon.png|apple-icon.png|manifest.webmanifest|brand/|quote/|icon-|sw.js|.*\\.(?:png|jpg|jpeg|webp|svg|woff2|ico)$).*)",
  ],
};
