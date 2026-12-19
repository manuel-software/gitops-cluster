// Per-repo settings. Everything else in website/ is the shared docs template
// (templates/docs-fumadocs in the pipeline repo); keep repo-specific values here.
export const site = {
  name: "kubernetes lab",
  repo: "mlrcbsousa/inception-of-things",
  branch: "main",
  // label shown as ~/<path> in the header, lowercase like the design system
  path: "kubernetes-lab",
  description: "Three small Kubernetes clusters: K3s on two Vagrant VMs joined by a token, K3s with three apps behind one Traefik ingress routed by Host header, and k3d with Argo CD deploying from git. Both clusters run in CI on k3d, with an explorer of every step in the browser.",
  // GitHub Pages project path; overridden by DOCS_BASE_PATH (empty for a custom domain)
  basePath: process.env.DOCS_BASE_PATH ?? "/inception-of-things",
  // the explorer lives at <basePath>/demo/ (web/dist copied in by scripts/sync.mjs)
  demo: true,
  portfolio: "https://manuel.software/projects/inception-of-things",
  // public URL of the site (for absolute link-preview URLs); no trailing slash
  url: process.env.SITE_URL ?? "https://mlrcbsousa.github.io/inception-of-things",
  // 1200×630 link-preview card, rendered by web/scripts/og.mjs into docs/assets/
  ogImage: "assets/og.jpg",
  ogAlt: "Three Kubernetes clusters: Traefik routing to three apps, Argo CD syncing from GitHub, and a K3s server with a worker",
};
