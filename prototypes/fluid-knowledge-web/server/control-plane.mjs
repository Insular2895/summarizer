export function controlPlaneConfig(env) {
  const gatewayToken = env.SUMMARIZ_ANALYSIS_GATEWAY_TOKEN;
  if (!/^[A-Za-z0-9_-]{32,128}$/.test(gatewayToken ?? "")) return null;
  try {
    const url = new URL(env.SUMMARIZ_CONTROL_PLANE_URL);
    const local = env.NODE_ENV !== "production" && url.protocol === "http:" && url.hostname === "127.0.0.1";
    if ((!local && url.protocol !== "https:") || url.username || url.password
      || url.pathname !== "/" || url.search || url.hash) return null;
    return { origin: url.origin, gatewayToken };
  } catch {
    return null;
  }
}

export function fetchControlPlane(controlPlane, path, options = {}) {
  return fetch(new URL(path, controlPlane.origin), {
    ...options,
    headers: { ...options.headers, accept: "application/json", authorization: `Bearer ${controlPlane.gatewayToken}` },
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
  });
}
