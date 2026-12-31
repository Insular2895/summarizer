import { createHmac, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { controlPlaneConfig, fetchControlPlane } from "./control-plane.mjs";
import { createSiteCookie, hasSiteSession } from "./site-session.mjs";

const deriveKey = promisify(scrypt);
const MAX_FORM_BYTES = 2_048;
const VIEWS = new Set(["home", "review", "history"]);
const LOGIN_HEADERS = {
  "cache-control": "no-store",
  "content-type": "text/html; charset=utf-8",
  "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; font-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
  "referrer-policy": "same-origin",
  "x-content-type-options": "nosniff",
  "x-robots-tag": "noindex, nofollow",
};

export function loginPath(url) {
  const view = url.searchParams.get("view");
  return VIEWS.has(view) ? `/connexion?view=${view}` : "/connexion";
}

export async function handleSiteLogin(request, auth, env, ip) {
  const url = new URL(request.url);
  const formAction = loginPath(url);
  const destination = "/" + formAction.slice("/connexion".length);
  if (request.method === "GET" || request.method === "HEAD") {
    if (hasSiteSession(request, auth)) return redirect(destination);
    return loginPage(formAction);
  }
  if (request.method !== "POST") {
    return new Response(null, { status: 405, headers: { allow: "GET, HEAD, POST", "cache-control": "no-store" } });
  }
  if (request.headers.get("origin") !== url.origin) {
    return loginPage(formAction, 403, "Rouvre la page de connexion pour réessayer.");
  }
  if (request.headers.get("content-type")?.split(";")[0] !== "application/x-www-form-urlencoded") {
    return loginPage(formAction, 415, "Le formulaire de connexion est invalide.");
  }
  if (Number(request.headers.get("content-length")) > MAX_FORM_BYTES) return loginPage(formAction, 413);
  const body = await request.text();
  if (Buffer.byteLength(body) > MAX_FORM_BYTES) return loginPage(formAction, 413);
  const password = new URLSearchParams(body).get("password");
  if (!password || password.length > 128) return loginPage(formAction, 400, "Saisis le mot de passe du site.");

  const controlPlane = controlPlaneConfig(env);
  try {
    if (controlPlane) {
      const key = createHmac("sha256", auth.key).update(`summariz-login-ip:${ip || "unknown"}`).digest("hex");
      const limit = await fetchControlPlane(controlPlane, "/api/internal/site-login-attempt", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ key }),
      });
      if (limit.status === 429) {
        return loginPage(formAction, 429, "Trop de tentatives. Réessaie dans une minute.", { "retry-after": "60" });
      }
      if (limit.status === 204) {
        const [salt, expected] = auth.passwordHash.split(":");
        const digest = await deriveKey(password, Buffer.from(salt, "hex"), 32);
        if (!timingSafeEqual(digest, Buffer.from(expected, "hex"))) {
          return loginPage(formAction, 401, "Mot de passe incorrect.");
        }
        return redirect(destination, { "set-cookie": createSiteCookie(auth) });
      }
    }
  } catch {
    // Keep the login closed if the server cannot verify the attempt.
  }
  return loginPage(formAction, 503, "La connexion est indisponible. Réessaie dans un instant.");
}

function redirect(location, headers) {
  return new Response(null, { status: 303, headers: { location, "cache-control": "no-store", ...headers } });
}

function loginPage(action, status = 200, message = "", headers) {
  return new Response(`<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Connexion à Summariz</title>
  <style>
    @font-face { font-family: Geist; src: url("/connexion.woff2") format("woff2"); font-weight: 100 900; font-display: swap; }
    * { box-sizing: border-box; }
    body { margin: 0; min-height: 100vh; min-height: 100dvh; display: grid; place-items: center; padding: 24px; background: #f3f5fc; color: #171a20; font: 16px Geist, system-ui, sans-serif; }
    main { width: min(100%, 400px); padding: clamp(20px, 6vw, 32px); border: 1px solid #e1e4ee; border-radius: 12px; background: #fff; box-shadow: 0 10px 28px #24305212; }
    h1 { margin: 0 0 24px; font-size: clamp(24px, 6vw, 30px); font-weight: 650; letter-spacing: -.045em; }
    form { display: grid; gap: 12px; }
    label { font-size: 14px; font-weight: 600; }
    input, button { min-height: 46px; border-radius: 8px; font: inherit; }
    input { width: 100%; padding: 0 12px; border: 1px solid #cdd3e2; color: inherit; background: #fff; }
    button { border: 0; background: #0866d7; color: #fff; font-weight: 650; cursor: pointer; }
    button:hover { background: #075abb; }
    :focus-visible { outline: 2px solid #0866d7; outline-offset: 3px; }
    p { margin: 0; color: #a62139; font-size: 14px; }
  </style>
</head>
<body>
  <main>
    <h1>Accès à Summariz</h1>
    <form method="post" action="${action}">
      <label for="password">Mot de passe</label>
      <input id="password" name="password" type="password" autocomplete="current-password" maxlength="128" required${message ? ' aria-describedby="login-error"' : ""}>
      ${message ? `<p id="login-error" role="alert">${message}</p>` : ""}
      <button type="submit">Entrer</button>
    </form>
  </main>
</body>
</html>`, { status, headers: { ...LOGIN_HEADERS, ...headers } });
}
