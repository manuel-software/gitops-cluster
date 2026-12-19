// Cluster explorer: a diagram of the three parts, scenarios to step
// through, and the repo line behind each step.
import { FILES, NODES, SCENARIOS, brokenRefs, lineOf, type NodeId, type Scenario } from "./stack";

const $ = <T extends HTMLElement>(s: string) => document.querySelector(s) as T;
const SVG = "http://www.w3.org/2000/svg";
const el = <K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>, text?: string) => {
  const e = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  if (text !== undefined) e.textContent = text;
  return e;
};

// ---- diagram -----------------------------------------------------------------
// Three areas, one per part: Part 2 (one K3s VM, top), Part 3 (k3d + Argo CD,
// middle), Part 1 (two K3s VMs, bottom).
const POS: Record<NodeId, { x: number; y: number; w: number; vol?: boolean }> = {
  you: { x: 180, y: 30, w: 130 },
  traefik: { x: 180, y: 132, w: 130 },
  app1: { x: 64, y: 200, w: 104 },
  app2: { x: 180, y: 200, w: 104 },
  app3: { x: 296, y: 200, w: 104 },
  git: { x: 64, y: 310, w: 104, vol: true },
  argocd: { x: 180, y: 310, w: 104 },
  dev: { x: 296, y: 310, w: 104 },
  server: { x: 110, y: 420, w: 130 },
  agent: { x: 260, y: 420, w: 120 },
};
const H = 44;
const EDGES: [NodeId, NodeId, string?][] = [
  ["you", "traefik"], ["traefik", "app1"], ["traefik", "app2"], ["traefik", "app3"],
  ["git", "argocd", "ro"], ["argocd", "dev"], ["server", "agent"],
];
const key = (a: NodeId, b: NodeId) => [a, b].sort().join("-");

const map = $("#map") as unknown as SVGSVGElement;
const area = (y: number, h: number, label: string) => {
  map.append(el("rect", { class: "net", x: 6, y, width: 348, height: h, rx: 10 }));
  map.append(el("text", { class: "netlabel", x: 14, y: y + 14 }, label));
};
area(84, 146, "part 2 · one VM, K3s, 192.168.56.110");
area(258, 82, "part 3 · k3d in docker + argo cd");
area(368, 82, "part 1 · two VMs, K3s server + agent");
const edgeEls = new Map<string, SVGLineElement>();
for (const [a, b, kind] of EDGES) {
  const pa = POS[a], pb = POS[b];
  const down = pb.y > pa.y;
  const line = el("line", { class: `edge${kind ? " " + kind : ""}`, x1: pa.x, y1: pa.y + (down ? H / 2 : 0), x2: pb.x, y2: pb.y - (down ? H / 2 : 0) });
  if (!down) { line.setAttribute("x1", String(pa.x + (pb.x > pa.x ? pa.w / 2 : -pa.w / 2))); line.setAttribute("x2", String(pb.x + (pa.x > pb.x ? pb.w / 2 : -pb.w / 2))); }
  edgeEls.set(key(a, b), line);
  map.append(line);
}
const nodeEls = new Map<NodeId, SVGGElement>();
for (const id of Object.keys(POS) as NodeId[]) {
  const p = POS[id], n = NODES[id];
  const g = el("g", { class: `node${p.vol ? " vol" : ""}`, "data-node": id, tabindex: 0, role: "button", "aria-label": `${n.label}: ${n.sub}` });
  g.append(el("rect", { x: p.x - p.w / 2, y: p.y - H / 2, width: p.w, height: H, rx: p.vol ? 18 : 8 }));
  g.append(el("text", { class: "l", x: p.x, y: p.y - 3, "text-anchor": "middle" }, n.label));
  g.append(el("text", { class: "sub", x: p.x, y: p.y + 12, "text-anchor": "middle" }, n.sub));
  g.addEventListener("click", () => pickNode(id));
  g.addEventListener("keydown", (e) => { if ((e as KeyboardEvent).key === "Enter") pickNode(id); });
  nodeEls.set(id, g);
  map.append(g);
}
const dot = el("circle", { id: "dot", r: 7, cx: POS.you.x, cy: POS.you.y });
map.append(dot);

// ---- state ---------------------------------------------------------------------
let scen: Scenario = SCENARIOS[0];
let step = 0; // index of the current step
let file = "p2/confs/ingress.yaml";
let hl = 0;
let timer = 0;

const scenEl = $("#scen"), summary = $("#summary"), now = $("#now"), pos = $("#pos"), stepsEl = $("#steps");
const tabs = $("#tabs"), code = $("#code"), where = $("#where");

for (const kind of ["request", "lifecycle"] as const) {
  const k = document.createElement("span"); k.className = "k"; k.textContent = kind === "request" ? "requests" : "lifecycle";
  scenEl.append(k);
  for (const s of SCENARIOS.filter((x) => x.kind === kind)) {
    const b = document.createElement("button");
    b.textContent = s.title; b.dataset.scenario = s.id;
    b.addEventListener("click", () => { stop(); go(s.id, 0); });
    scenEl.append(b);
  }
}

function go(id: string, i: number) {
  scen = SCENARIOS.find((s) => s.id === id) ?? SCENARIOS[0];
  step = Math.max(0, Math.min(i, scen.steps.length - 1));
  const st = scen.steps[step];
  if (st.ref) { file = st.ref.file; hl = lineOf(st.ref); }
  else { const f = NODES[st.at].files[0]; if (f) { file = f; hl = 0; } }
  render();
  history.replaceState(null, "", `#${scen.id}/${step + 1}`);
}

function pickNode(id: NodeId) {
  const f = NODES[id].files;
  if (!f.length) return;
  file = f.includes(file) ? file : f[0];
  hl = 0;
  for (const [n, g] of nodeEls) g.classList.toggle("sel", n === id);
  renderFile();
}

function render() {
  for (const b of scenEl.querySelectorAll<HTMLButtonElement>("button")) b.setAttribute("aria-pressed", String(b.dataset.scenario === scen.id));
  summary.textContent = scen.summary;
  const st = scen.steps[step];
  const visited = new Set(scen.steps.slice(0, step + 1).map((s) => s.at));
  for (const [id, g] of nodeEls) {
    g.classList.toggle("on", visited.has(id));
    g.classList.toggle("refused", id === st.at && st.result === "refused");
    g.classList.toggle("sel", id === st.at);
  }
  const used = new Set(scen.steps.slice(0, step + 1).filter((s) => s.from).map((s) => key(s.from!, s.at)));
  for (const [k, e] of edgeEls) e.classList.toggle("on", used.has(k));
  dot.setAttribute("cx", String(POS[st.at].x)); dot.setAttribute("cy", String(POS[st.at].y - H / 2 - 2));
  dot.classList.toggle("refused", st.result === "refused");
  now.textContent = st.text;
  now.className = st.result ?? "";
  pos.textContent = `step ${step + 1} of ${scen.steps.length}`;
  $<HTMLButtonElement>("[data-prev]").disabled = step === 0;
  $<HTMLButtonElement>("[data-next]").disabled = step === scen.steps.length - 1;
  stepsEl.replaceChildren(...scen.steps.map((s, i) => {
    const li = document.createElement("li");
    li.textContent = s.text;
    li.className = i === step ? "cur" : i < step ? "on" : "";
    li.addEventListener("click", () => { stop(); go(scen.id, i); });
    return li;
  }));
  document.body.dataset.scenario = scen.id;
  document.body.dataset.step = String(step + 1);
  document.body.dataset.result = st.result ?? "";
  renderFile();
}

function renderFile() {
  const owner = (Object.keys(NODES) as NodeId[]).find((n) => NODES[n].files.includes(file)) ?? "traefik";
  const list = NODES[owner].files.length ? NODES[owner].files : [file];
  tabs.replaceChildren(...list.map((f) => {
    const b = document.createElement("button");
    b.setAttribute("role", "tab"); b.setAttribute("aria-selected", String(f === file));
    b.textContent = f.split("/").pop()!;
    b.title = f;
    b.addEventListener("click", () => { file = f; hl = 0; renderFile(); });
    return b;
  }));
  const lines = (FILES[file] ?? "").replace(/\n$/, "").split("\n");
  code.replaceChildren(...lines.map((l, i) => {
    const s = document.createElement("span");
    s.dataset.n = String(i + 1);
    s.textContent = l || " ";
    if (i + 1 === hl) s.className = "hl";
    return s;
  }));
  where.textContent = hl ? `${file}, line ${hl}` : file;
  document.body.dataset.file = file;
  document.body.dataset.line = String(hl);
  const mark = code.querySelector<HTMLElement>(".hl");
  code.scrollTop = mark ? Math.max(0, mark.offsetTop - code.clientHeight / 3) : 0;
}

// ---- controls --------------------------------------------------------------------
function stop() { clearInterval(timer); timer = 0; $("[data-play]").textContent = "Play"; }
$("[data-prev]").addEventListener("click", () => { stop(); go(scen.id, step - 1); });
$("[data-next]").addEventListener("click", () => { stop(); go(scen.id, step + 1); });
$("[data-play]").addEventListener("click", () => {
  if (timer) return stop();
  if (step === scen.steps.length - 1) go(scen.id, 0);
  $("[data-play]").textContent = "Pause";
  timer = window.setInterval(() => { if (step >= scen.steps.length - 1) stop(); else go(scen.id, step + 1); }, 1800);
});
$("[data-share]").addEventListener("click", async () => {
  const url = location.href;
  try {
    if (navigator.share) await navigator.share({ title: "Stack explorer", text: `${scen.title}, step ${step + 1}`, url });
    else { await navigator.clipboard.writeText(url); $("[data-share]").textContent = "Link copied"; setTimeout(() => ($("[data-share]").textContent = "Share"), 1500); }
  } catch { /* cancelled */ }
});
document.addEventListener("keydown", (e) => {
  if (e.target instanceof HTMLElement && e.target.closest("button, a, [tabindex]") && e.key === "Enter") return;
  if (e.key === "ArrowRight") { stop(); go(scen.id, step + 1); }
  if (e.key === "ArrowLeft") { stop(); go(scen.id, step - 1); }
});

function fromHash() {
  const [id, n] = decodeURIComponent(location.hash.slice(1)).split("/");
  go(SCENARIOS.some((s) => s.id === id) ? id : SCENARIOS[0].id, (Number(n) || 1) - 1);
}
window.addEventListener("hashchange", fromHash);
fromHash();

// Probe for the Playwright tests.
(globalThis as unknown as { stack: unknown }).stack = {
  scenarios: SCENARIOS.map((s) => ({ id: s.id, steps: s.steps.length, result: s.steps.at(-1)!.result })),
  brokenRefs, go, files: Object.keys(FILES),
};
document.body.dataset.ready = "true";
