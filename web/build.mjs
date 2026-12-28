// Build one self-contained index.html: type-check, bundle with esbuild,
// inline the bundle into the page, stamp the version.
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from "node:fs";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { build } from "esbuild";

// Version stamp: shown in the page and written to dist/version.json, so a
// test can check that the live site serves the commit that was deployed.
const git = (...a) => { try { return execFileSync("git", a, { encoding: "utf8" }).trim(); } catch { return ""; } };
const sha = process.env.GITHUB_SHA || git("rev-parse", "HEAD") || "unknown";
const version = git("describe", "--tags", "--always", "--dirty") || sha.slice(0, 7);
const stamp = { version, sha, built: new Date().toISOString() };
// Public URL for absolute link-preview URLs (og:image must be absolute).
const siteUrl = (process.env.SITE_URL ?? "https://mlrcbsousa.github.io/gitops-cluster").replace(/\/$/, "");

// The repo files the explorer shows, bundled into the page.
const paths = [
  "p1/Vagrantfile", "p1/scripts/master.sh", "p1/scripts/worker.sh",
  "p2/Vagrantfile", "p2/scripts/bootstrap.sh", "p2/confs/apps.yaml", "p2/confs/ingress.yaml",
  "p3/scripts/setup-cluster.sh", "p3/scripts/setup-argocd.sh", "p3/argocd/application.yaml",
  "p3/confs/deployment.yaml", "p3/confs/service.yaml", "p3/confs/ingress.yaml",
];
const files = Object.fromEntries(paths.map((p) => [p, readFileSync(`../${p}`, "utf8")]));
writeFileSync("src/files.gen.json", JSON.stringify(files));

execFileSync("npx", ["tsc", "--noEmit"], { stdio: "inherit" });
// Every scenario step must still point at a real line.
{
  const check = await build({ entryPoints: ["src/stack.ts"], bundle: true, format: "esm", write: false, platform: "node" });
  const mod = await import("data:text/javascript;base64," + Buffer.from(check.outputFiles[0].text).toString("base64"));
  const broken = mod.brokenRefs();
  if (broken.length) { console.error("scenario lines not found:\n  " + broken.join("\n  ")); process.exit(1); }
}
mkdirSync("dist", { recursive: true });
const out = await build({ entryPoints: ["src/boot.ts"], bundle: true, format: "iife", minify: true, write: false, target: "es2022" });
const js = out.outputFiles[0].text.replace(/<\/script/g, "<\\/script");
// Shared look: the tokens' demo stylesheet, inlined before the page's own <style>.
const tokensCss = (f) => readFileSync(createRequire(import.meta.url).resolve(`@manuel-software/tokens/${f}`), "utf8");
// The code panes stay dark in both themes: tokens.css's .dark block gives them the dark values.
const darkScope = /^\.dark \{[\s\S]*?^\}/m.exec(tokensCss("tokens.css"))?.[0];
if (!darkScope) throw new Error("no .dark block in @manuel-software/tokens/tokens.css");
const demoCss = `${tokensCss("demo.css")}\n${darkScope}\n`;
const html = readFileSync("index.template.html", "utf8")
  .replace("/*DEMO_CSS*/", () => demoCss)
  .replace("/*BUNDLE*/", () => js)
  .replaceAll("__VERSION__", version)
  .replace("__SHA__", sha)
  .replaceAll("__SITE_URL__", siteUrl);
writeFileSync("dist/index.html", html);
try { copyFileSync("../docs/assets/og-demo.jpg", "dist/og.jpg"); } catch { console.warn("no og-demo.jpg yet: npm run og"); } // link-preview card
writeFileSync("dist/version.json", JSON.stringify(stamp, null, 2) + "\n");
console.log("dist/index.html", version, html.length, "bytes");
