// The three clusters as data: the parts on the diagram, the repo files behind
// each part, and step-by-step scenarios (requests, a worker joining, a GitOps
// rollout, self-heal). Every step points at the line in the real file that
// makes it happen; build.mjs and the Playwright tests fail if a line is gone.
import files from "./files.gen.json";

export type NodeId = "you" | "traefik" | "app1" | "app2" | "app3" | "git" | "argocd" | "dev" | "server" | "agent";
export type Ref = { file: string; find: string };
export type Step = { at: NodeId; from?: NodeId; text: string; ref?: Ref; result?: "ok" | "refused" };
export type Scenario = { id: string; title: string; kind: "request" | "lifecycle"; summary: string; steps: Step[] };

export const FILES = files as Record<string, string>;

export const NODES: Record<NodeId, { label: string; sub: string; files: string[] }> = {
  you: { label: "you", sub: "curl or a browser", files: [] },
  traefik: { label: "traefik :80", sub: "ingress controller", files: ["p2/confs/ingress.yaml", "p2/scripts/bootstrap.sh", "p2/Vagrantfile"] },
  app1: { label: "app-one", sub: "1 pod", files: ["p2/confs/apps.yaml"] },
  app2: { label: "app-two", sub: "3 pods", files: ["p2/confs/apps.yaml"] },
  app3: { label: "app-three", sub: "1 pod, default", files: ["p2/confs/apps.yaml"] },
  git: { label: "github", sub: "p3/confs", files: ["p3/confs/deployment.yaml", "p3/confs/service.yaml", "p3/confs/ingress.yaml"] },
  argocd: { label: "argo cd", sub: "ns argocd", files: ["p3/argocd/application.yaml", "p3/scripts/setup-argocd.sh"] },
  dev: { label: "iot app", sub: "ns dev :8888", files: ["p3/scripts/setup-cluster.sh", "p3/confs/deployment.yaml", "p3/confs/service.yaml"] },
  server: { label: "server", sub: "192.168.56.110", files: ["p1/Vagrantfile", "p1/scripts/master.sh"] },
  agent: { label: "worker", sub: "192.168.56.111", files: ["p1/scripts/worker.sh"] },
};

const r = (file: string, find: string): Ref => ({ file, find });
const ING = "p2/confs/ingress.yaml", APPS = "p2/confs/apps.yaml";

export const SCENARIOS: Scenario[] = [
  {
    id: "app1", kind: "request", title: "curl app1.com",
    summary: "One IP, three apps: the Host header picks the first one.",
    steps: [
      { at: "traefik", from: "you", text: "curl -H 'Host: app1.com' 192.168.56.110 reaches port 80 on the VM. K3s runs Traefik there as its ingress controller.", ref: r(ING, "ingressClassName: traefik") },
      { at: "traefik", text: "Traefik reads the Ingress rules and matches the Host header against them.", ref: r(ING, "- host: app1.com") },
      { at: "app1", from: "traefik", text: "The rule's backend is the app-one Service on port 80.", ref: r(ING, "name: app-one      # Forward to the Service named \"app-one\"") },
      { at: "app1", text: "The Service forwards to port 8080 on the pod labelled app: app-one.", ref: r(APPS, "targetPort: 8080      # Port on the POD to forward to") },
      { at: "you", from: "app1", text: "http-echo answers with its text: Hello from app one.", ref: r(APPS, "- \"-text=Hello from app one\""), result: "ok" },
    ],
  },
  {
    id: "app2", kind: "request", title: "curl app2.com",
    summary: "Same IP, other Host: app two, which runs three replicas behind one Service.",
    steps: [
      { at: "traefik", from: "you", text: "The request arrives at the same Traefik on port 80, with Host: app2.com.", ref: r(ING, "- host: app2.com") },
      { at: "app2", from: "traefik", text: "The app-two Service has three endpoints, one per replica. Each request goes to one of them.", ref: r(APPS, "replicas: 3") },
      { at: "you", from: "app2", text: "Any of the three pods answers: Hello from app two.", ref: r(APPS, "- \"-text=Hello from app two\""), result: "ok" },
    ],
  },
  {
    id: "default", kind: "request", title: "curl the bare IP",
    summary: "No Host rule matches, so the rule without a host catches it.",
    steps: [
      { at: "traefik", from: "you", text: "curl 192.168.56.110 sends Host: 192.168.56.110, which is neither app1.com nor app2.com.", ref: r(ING, "# Rule 3: NO host field = catch-all / default rule.") },
      { at: "app3", from: "traefik", text: "The third rule has no host, so it matches everything else and sends it to app-three.", ref: r(ING, "name: app-three") },
      { at: "you", from: "app3", text: "Hello from app three.", ref: r(APPS, "- \"-text=Hello from app three\""), result: "ok" },
    ],
  },
  {
    id: "join", kind: "lifecycle", title: "A worker joins",
    summary: "Part 1: two VMs, a K3s server and an agent that joins it with a token.",
    steps: [
      { at: "server", text: "Vagrant starts the server VM on the private network at .110.", ref: r("p1/Vagrantfile", "master.vm.network :private_network, ip: \"192.168.56.110\"") },
      { at: "server", text: "K3s installs in server mode and listens on that address, not on the NAT interface.", ref: r("p1/scripts/master.sh", "--node-ip=192.168.56.110") },
      { at: "server", text: "The join token is copied to /vagrant, the folder both VMs share with the host.", ref: r("p1/scripts/master.sh", "sudo cp /var/lib/rancher/k3s/server/node-token /vagrant/token") },
      { at: "agent", from: "server", text: "The worker installs K3s in agent mode, pointing at the server's API on 6443.", ref: r("p1/scripts/worker.sh", "--server=https://192.168.56.110:6443") },
      { at: "agent", text: "It authenticates with the shared token.", ref: r("p1/scripts/worker.sh", "--token-file=/vagrant/token") },
      { at: "agent", text: "Then the token is deleted from the shared folder. kubectl get nodes on the server now lists two nodes.", ref: r("p1/scripts/worker.sh", "sudo rm /vagrant/token"), result: "ok" },
    ],
  },
  {
    id: "p3", kind: "request", title: "curl localhost:8080",
    summary: "Part 3: the app in the dev namespace, through k3d's load balancer.",
    steps: [
      { at: "dev", from: "you", text: "k3d runs the cluster in Docker and maps host port 8080 to port 80 of its load balancer.", ref: r("p3/scripts/setup-cluster.sh", "--port \"${HTTP_PORT}:80@loadbalancer\"") },
      { at: "dev", text: "Traefik in the cluster sends every path to the app's Service.", ref: r("p3/confs/ingress.yaml", "name: iot-app-service") },
      { at: "dev", text: "The Service forwards to port 8888 on the app's pod.", ref: r("p3/confs/service.yaml", "targetPort: 8888") },
      { at: "you", from: "dev", text: "The app answers with JSON that names its version and pod, as recorded in CI: {\"message\": \"v1\", \"pod\": \"mvan-pee-app-…\", \"status\": \"ok\"}. It stays v1 until git says otherwise.", ref: r("p3/confs/deployment.yaml", "image: mvpee/iot-app:v1"), result: "ok" },
    ],
  },
  {
    id: "v2", kind: "lifecycle", title: "Ship v2 with a commit",
    summary: "GitOps: change the tag in git, Argo CD rolls it out.",
    steps: [
      { at: "git", text: "Change v1 to v2 in deployment.yaml, commit and push. Nothing runs kubectl.", ref: r("p3/confs/deployment.yaml", "image: mvpee/iot-app:v1") },
      { at: "argocd", from: "git", text: "Argo CD watches this path in this repository. It polls every 3 minutes, or at once on Refresh.", ref: r("p3/argocd/application.yaml", "path: p3/confs") },
      { at: "argocd", text: "Git and the cluster differ, so the app is OutOfSync. Automated sync applies git.", ref: r("p3/argocd/application.yaml", "automated:") },
      { at: "dev", from: "argocd", text: "The Deployment in dev gets the new image and starts a v2 pod next to the v1 pod.", ref: r("p3/argocd/application.yaml", "namespace: dev") },
      { at: "dev", text: "The new pod gets traffic only once /health answers.", ref: r("p3/confs/deployment.yaml", "readinessProbe:") },
      { at: "dev", text: "Then the v1 pod is removed. curl localhost:8080 now says v2.", ref: r("p3/confs/deployment.yaml", "replicas: 1"), result: "ok" },
    ],
  },
  {
    id: "heal", kind: "lifecycle", title: "Someone scales by hand",
    summary: "kubectl scale --replicas=3, and Argo CD puts it back.",
    steps: [
      { at: "dev", text: "kubectl scale sets the Deployment to 3 replicas. Git still says 1.", ref: r("p3/confs/deployment.yaml", "replicas: 1") },
      { at: "argocd", from: "dev", text: "Argo CD sees the live object drift from git.", ref: r("p3/argocd/application.yaml", "targetRevision: main") },
      { at: "dev", from: "argocd", text: "selfHeal is on, so it syncs again and the extra pods go away. The CI test does exactly this.", ref: r("p3/argocd/application.yaml", "selfHeal: true"), result: "ok" },
    ],
  },
  {
    id: "direct", kind: "request", title: "curl the pod port 8888",
    summary: "The Service is ClusterIP: only the cluster can reach it.",
    steps: [
      { at: "dev", from: "you", text: "localhost:8888 is not mapped by k3d, and the Service has no external address. The only way in is the ingress on 8080, or kubectl port-forward.", ref: r("p3/confs/service.yaml", "type: ClusterIP"), result: "refused" },
    ],
  },
];

/** 1-based line of a ref in its file, or 0 when the text is gone. */
export function lineOf(ref: Ref): number {
  const text = FILES[ref.file];
  if (text === undefined) return 0;
  const i = text.indexOf(ref.find);
  return i < 0 ? 0 : text.slice(0, i).split("\n").length;
}

/** Every ref that no longer matches its file, as "file: text". */
export function brokenRefs(): string[] {
  return SCENARIOS.flatMap((s) => s.steps).filter((st) => st.ref && !lineOf(st.ref)).map((st) => `${st.ref!.file}: ${st.ref!.find}`);
}
