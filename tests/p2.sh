#!/bin/sh
# Part 2 on a throwaway k3d cluster: the same manifests and the same Traefik
# ingress controller as the K3s VM, without Vagrant. Checks that the Host
# header picks the app and that app two runs three replicas.
#   sh tests/p2.sh      (needs docker, k3d, kubectl; uses port 8081)
set -eu
cd "$(dirname "$0")/.."
. tests/lib.sh
PORT=${PORT:-8081}

echo "== p2: three apps behind one ingress"
cluster iot-p2 --port "$PORT:80@loadbalancer" --agents 0
kubectl apply -f p2/confs/apps.yaml >/dev/null
kubectl apply -f p2/confs/ingress.yaml >/dev/null
for d in app-one app-two app-three; do kubectl rollout status "deployment/$d" --timeout=180s >/dev/null; done
ok "deployments rolled out"

get() { curl -s --max-time 5 "$@" "http://localhost:$PORT/"; }
# Traefik picks up the ingress a moment after the pods are ready
retry 30 sh -c "curl -s --max-time 5 -H 'Host: app1.com' http://localhost:$PORT/ | grep -q 'app one'" || true

expect "Host: app1.com -> app one" "$(get -H 'Host: app1.com')" "Hello from app one"
expect "Host: app2.com -> app two" "$(get -H 'Host: app2.com')" "Hello from app two"
expect "no Host match -> app three (default rule)" "$(get -H 'Host: anything.example')" "Hello from app three"
expect "bare IP -> app three" "$(get)" "Hello from app three"
expect "app two has 3 ready pods" "$(kubectl get deployment app-two -o jsonpath='{.status.readyReplicas}')" "3"
expect "app two's service has 3 endpoints" "$(kubectl get endpoints app-two -o jsonpath='{range .subsets[*].addresses[*]}x{end}')" "xxx"
expect "app one has 1 pod" "$(kubectl get deployment app-one -o jsonpath='{.status.readyReplicas}')" "1"
expect "ingress class is traefik" "$(kubectl get ingress app-ingress -o jsonpath='{.spec.ingressClassName}')" "traefik"

finish
