import { copyFile, cp, mkdtemp, mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const root = new URL("../", import.meta.url);
const output = await mkdtemp(join(tmpdir(), "summariz-vercel-analysis-"));
const config = JSON.parse(await readFile(new URL("vercel.preview.json", root), "utf8"));
config.proxy = { entrypoint: "proxy.js" };
config.installCommand = "npm install --omit=dev --ignore-scripts";
const { headers } = config.headers[0];
const policy = headers.find(({ key }) => key === "Content-Security-Policy");
policy.value = policy.value
  .replace("img-src 'self' data: blob:", "img-src 'self' data: blob: https://i.ytimg.com")
  .replace("connect-src 'none'", "connect-src 'self'")
  .replace("form-action 'none'", "form-action 'self'");
headers.push({ key: "Cache-Control", value: "private, no-store" });
headers.find(({ key }) => key === "Referrer-Policy").value = "same-origin";

await Promise.all([
  cp(new URL("dist/client", root), join(output, "public"), { recursive: true }),
  cp(new URL("server", root), join(output, "server"), { recursive: true }),
  mkdir(join(output, "api")),
  mkdir(join(output, "src")),
  copyFile(new URL("proxy.js", root), join(output, "proxy.js")),
  writeFile(join(output, "package.json"), JSON.stringify({
    private: true,
    type: "module",
    dependencies: { "@vercel/functions": "3.12.0" },
  }, null, 2) + "\n"),
  writeFile(join(output, "vercel.json"), JSON.stringify(config, null, 2) + "\n"),
]);
await Promise.all([
  copyFile(new URL("api/analysis.mjs", root), join(output, "api/analysis.mjs")),
  copyFile(new URL("api/maxi-brain.mjs", root), join(output, "api/maxi-brain.mjs")),
  copyFile(new URL("src/summary-card.mjs", root), join(output, "src/summary-card.mjs")),
  copyFile(
    new URL("node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2", root),
    join(output, "public/connexion.woff2"),
  ),
]);
console.log(output);
