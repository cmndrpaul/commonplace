/** Returns a same-site path, or "" for anything a browser would treat as another site. */
export function safeInternalPath(value: unknown) {
  if (typeof value !== "string" || !value.startsWith("/")) return "";
  try {
    const base = "http://internal.invalid";
    const url = new URL(value, base);
    const path = url.pathname + url.search + url.hash;
    return url.origin === base && !path.startsWith("//") ? path : "";
  } catch {
    return "";
  }
}
