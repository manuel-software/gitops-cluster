#!/bin/sh
# Part 3 end to end on k3d: the repo's own scripts create the cluster and
# install Argo CD, then Argo CD syncs p3/confs from GitHub into dev.
#   REVISION=<branch or sha> sh tests/p3.sh
# REVISION is the git revision Argo CD should deploy (default: main); CI
# passes the commit under test. Uses ports 8080, 8443 and 6550 like the script.
set -eu
cd "$(dirname "$0")/.."
. tests/lib.sh
REVISION=${REVISION:-main}

echo "== p3: k3d + Argo CD + GitOps (revision $REVISION)"
bash p3/scripts/setup-cluster.sh >/dev/null
CLUSTER=iot-cluster
trap 'k3d cluster delete "$CLUSTER" >/dev/null 2>&1 || true' EXIT
ok "setup-cluster.sh"

# setup-argocd.sh applies argocd/application.yaml; point it at the revision
# under test first (and back afterwards).
cp p3/argocd/application.yaml /tmp/iot-application.yaml
sed -i "s#targetRevision: main#targetRevision: $REVISION#" p3/argocd/application.yaml
bash p3/scripts/setup-argocd.sh >/dev/null || true
cp /tmp/iot-application.yaml p3/argocd/application.yaml
expect "argocd-server is available" "$(kubectl -n argocd get deployment argocd-server -o jsonpath='{.status.availableReplicas}')" "1"
bash p3/scripts/setup-dev.sh >/dev/null
ok "setup-dev.sh"

status() { kubectl -n argocd get application iot-app -o jsonpath='{.status.sync.status}/{.status.health.status}' 2>/dev/null; }
# A first comparison that fails (repo server or cluster DNS still starting)
# leaves the app at Unknown until the next poll, 3 minutes or more later.
# Ask Argo CD to look again on every try, like "Refresh" in the UI.
synced() {
  kubectl -n argocd annotate application iot-app argocd.argoproj.io/refresh=normal --overwrite >/dev/null 2>&1 || true
  status | grep -q 'Synced/Healthy'
}
retry 60 synced || true
expect "Application is Synced and Healthy" "$(status)" "Synced/Healthy"
if [ "$(status)" != "Synced/Healthy" ]; then
  kubectl -n argocd get application iot-app -o jsonpath='{range .status.conditions[*]}  condition: {.type}: {.message}{"\n"}{end}' || true
fi
echo "  deployed revision: $(kubectl -n argocd get application iot-app -o jsonpath='{.status.sync.revision}')"
expect "app runs image v1" "$(kubectl -n dev get deployment mvan-pee-app -o jsonpath='{.spec.template.spec.containers[0].image}')" "mvpee/iot-app:v1"
expect "app pod is ready" "$(kubectl -n dev get deployment mvan-pee-app -o jsonpath='{.status.readyReplicas}')" "1"

retry 20 curl -sf -o /dev/null --max-time 5 http://localhost:8080/ || true
body=$(curl -s --max-time 5 http://localhost:8080/ || true)
echo "  app says: $body"
expect "ingress on :8080 reaches the app, which says v1" "$body" "\"message\":\"v1\""

# selfHeal: a change made by hand is undone from git
kubectl -n dev scale deployment mvan-pee-app --replicas=3 >/dev/null
sleep 5
retry 24 sh -c "[ \"\$(kubectl -n dev get deployment mvan-pee-app -o jsonpath='{.spec.replicas}')\" = 1 ]" || true
expect "self-heal: replicas back to 1 after a manual scale" "$(kubectl -n dev get deployment mvan-pee-app -o jsonpath='{.spec.replicas}')" "1"

finish
