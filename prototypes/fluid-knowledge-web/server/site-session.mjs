import { createHmac, timingSafeEqual } from "node:crypto";

const SESSION_COOKIE = "__Host-summariz-site";
const SESSION_SECONDS = 7 * 24 * 60 * 60;

export function siteAuthConfig(env) {
  const { SUMMARIZ_SITE_SESSION_KEY: key, SUMMARIZ_SITE_PASSWORD_HASH: passwordHash } = env;
  if (!/^[a-f0-9]{64}$/.test(key ?? "") || !/^[a-f0-9]{32}:[a-f0-9]{64}$/.test(passwordHash ?? "")) return null;
  return { key: Buffer.from(key, "hex"), passwordHash };
}

export function hasSiteSession(request, auth) {
  const value = request.headers.get("cookie")?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${SESSION_COOKIE}=`))
    ?.slice(SESSION_COOKIE.length + 1);
  const match = /^(\d{1,12})\.([A-Za-z0-9_-]{43})$/.exec(value ?? "");
  if (!match) return false;
  const expires = Number(match[1]);
  const now = Math.floor(Date.now() / 1_000);
  return expires > now && expires <= now + SESSION_SECONDS
    && timingSafeEqual(Buffer.from(match[2]), Buffer.from(signature(auth, expires)));
}

export function createSiteCookie(auth) {
  const expires = Math.floor(Date.now() / 1_000) + SESSION_SECONDS;
  return `${SESSION_COOKIE}=${expires}.${signature(auth, expires)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_SECONDS}`;
}

function signature(auth, expires) {
  return createHmac("sha256", auth.key)
    .update(`summariz-site-session:${auth.passwordHash}:${expires}`)
    .digest("base64url");
}
