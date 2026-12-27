/** Session cookies are only read on the server, so page scripts never need access to them. */
export const authCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: Boolean(process.env.VERCEL) || Boolean(process.env.NEXT_PUBLIC_SITE_URL?.startsWith("https://")),
};

export const fetchWithTimeout: typeof fetch = (input, init) => {
  const url = input instanceof Request ? input.url : String(input);
  const timeout = AbortSignal.timeout(url.includes("/storage/v1/") ? 30_000 : 8_000);
  return fetch(input, { ...init, signal: init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout });
};

/** Auth retries token refreshes for up to 30s during an outage; stop waiting well before that. */
export function withDeadline<T>(promise: Promise<T>, fallback: T, ms = 4_000): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const deadline = new Promise<T>((resolve) => { timer = setTimeout(() => resolve(fallback), ms); });
  return Promise.race([promise.catch(() => fallback), deadline]).finally(() => clearTimeout(timer));
}
