import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { authCookieOptions, fetchWithTimeout, withDeadline } from "@/lib/supabase/options";
import type { Database } from "@/types/database";

const isDev = process.env.NODE_ENV === "development";

function contentSecurityPolicy(supabaseUrl: string | undefined) {
  const nonce = btoa(crypto.randomUUID());
  const storage = supabaseUrl ? ` ${new URL(supabaseUrl).origin}` : "";
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob:${storage}`,
    "font-src 'self'",
    `connect-src 'self'${isDev ? " ws: wss:" : ""}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const csp = contentSecurityPolicy(url);

  // Next.js reads the nonce from the request header and adds it to its own scripts.
  const nextResponse = () => {
    const headers = new Headers(request.headers);
    headers.set("Content-Security-Policy", csp);
    const next = NextResponse.next({ request: { headers } });
    next.headers.set("Content-Security-Policy", csp);
    return next;
  };

  let response = nextResponse();
  const hasSession = request.cookies.getAll().some(({ name }) => name.startsWith("sb-"));
  if (!url || !anonKey || !hasSession) return response;

  const supabase = createServerClient<Database>(url, anonKey, {
    global: { fetch: fetchWithTimeout },
    cookieOptions: authCookieOptions,
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = nextResponse();
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers ?? {}).forEach(([key, value]) => response.headers.set(key, value));
      },
    },
  });

  // Email confirmation links return to the home page with a one-time code.
  const code = request.nextUrl.pathname === "/" ? request.nextUrl.searchParams.get("code") : null;
  if (code) {
    await withDeadline(supabase.auth.exchangeCodeForSession(code).then(() => null), null);
    const redirect = NextResponse.redirect(new URL("/", request.url));
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    return redirect;
  }

  // Refreshes an expiring session; otherwise makes no network call. This is not an access check:
  // pages verify the token with getViewer() and mutations with getAuthenticatedContext().
  await withDeadline(supabase.auth.getSession().then(() => null), null);
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|thumbnails/|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
