import { ipAddress, next } from "./server/adapters/vercel.mjs";
import { handleSiteLogin, loginPath } from "./server/site-login.mjs";
import { hasSiteSession, siteAuthConfig } from "./server/site-session.mjs";

export default function proxy(request) {
  const url = new URL(request.url);
  if (url.pathname === "/connexion.woff2" && ["GET", "HEAD"].includes(request.method)) return next();

  const auth = siteAuthConfig(process.env);
  if (!auth) {
    return new Response("La connexion à Summariz est indisponible.", {
      status: 503,
      headers: { "cache-control": "no-store", "content-type": "text/plain; charset=utf-8" },
    });
  }
  if (url.pathname === "/connexion") return handleSiteLogin(request, auth, process.env, ipAddress(request));
  if (hasSiteSession(request, auth)) return next();
  if (url.pathname.startsWith("/api/")) {
    return Response.json({ error: "Connecte-toi à Summariz.", code: "SIGN_IN_REQUIRED" }, {
      status: 401,
      headers: { "cache-control": "no-store" },
    });
  }
  return new Response(null, {
    status: 303,
    headers: { location: loginPath(url), "cache-control": "no-store" },
  });
}
