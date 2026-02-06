#!/bin/bash
set -e
GREEN="\033[32m"
RED="\033[31m"
RESET="\033[0m"

# Install dependencies
echo "Installing dependencies..."
if apt-get update -qq && apt-get install -y -qq curl net-tools; then
  echo -e "${GREEN}Prerequisites OK${RESET}"
else
  echo -e "${RED}Prerequisites FAILED${RESET}"
  exit 1
fi

# Detect interface that has 192.168.56.110 (Vagrant private_network)
FLANNEL_IFACE=$(ip -o -4 addr list | grep 192.168.56.110 | awk '{print $2}' | head -1)
if [ -z "$FLANNEL_IFACE" ]; then
  FLANNEL_IFACE="enp0s8"
  echo "Could not detect interface for 192.168.56.110, using $FLANNEL_IFACE"
else
  echo "Using interface $FLANNEL_IFACE for flannel"
fi

# Install K3s server (no Traefik; we use NGINX Ingress)
echo "Installing K3s server..."
curl -sfL https://get.k3s.io | sh -s - server \
  --write-kubeconfig-mode 644 \
  --write-kubeconfig=/vagrant/k3s.yaml \
  --tls-san="$(hostname)" \
  --node-ip=192.168.56.110 \
  --bind-address=192.168.56.110 \
  --advertise-address=192.168.56.110 \
  --flannel-iface="$FLANNEL_IFACE" \
  --disable traefik

# Kubeconfig path (sudo does not pass KUBECONFIG, so we pass --kubeconfig for each kubectl)
KUBECONFIG=/etc/rancher/k3s/k3s.yaml

# Wait for K3s to be ready
echo "Waiting for K3s to be ready..."
until sudo kubectl --kubeconfig="$KUBECONFIG" get nodes 2>/dev/null | grep -q Ready; do
  echo "K3s not ready yet, retrying in 5s..."
  sleep 5
done
echo -e "${GREEN}K3s is ready${RESET}"

# Copy kubeconfig to vagrant for host use
sudo cp "$KUBECONFIG" /vagrant/k3s.yaml
sudo chmod 644 /vagrant/k3s.yaml
sudo sed -i 's/127.0.0.1/192.168.56.110/g' /vagrant/k3s.yaml

# Install NGINX Ingress controller (bare-metal)
echo "Installing NGINX Ingress controller..."
sudo kubectl --kubeconfig="$KUBECONFIG" apply -f https://raw.githubusercontent.com/kubernetes/ingress-nginx/main/deploy/static/provider/baremetal/deploy.yaml

# Wait for ingress controller to be available
echo "Waiting for NGINX Ingress controller..."
sudo kubectl --kubeconfig="$KUBECONFIG" wait deployment ingress-nginx-controller \
  -n ingress-nginx \
  --for=condition=Available \
  --timeout=120s

# Wait for admission webhook endpoint (needed before applying Ingress)
echo "Waiting for admission webhook..."
until sudo kubectl --kubeconfig="$KUBECONFIG" get endpoints ingress-nginx-controller-admission -n ingress-nginx -o jsonpath='{.subsets[*].addresses[*].ip}' 2>/dev/null | grep -q '[0-9]'; do
  echo "Waiting for admission webhook..."
  sleep 2
done

# Deploy apps and Ingress
echo "Deploying apps..."
sudo kubectl --kubeconfig="$KUBECONFIG" apply -f /vagrant/confs/apps.yaml
echo "Deploying Ingress..."
sudo kubectl --kubeconfig="$KUBECONFIG" apply -f /vagrant/confs/ingress.yaml

# Patch NGINX Ingress to bind hostPort 80 and 443 (so VM:80 receives traffic)
echo "Patching Ingress controller for hostPort 80/443..."
sudo kubectl --kubeconfig="$KUBECONFIG" patch deployment ingress-nginx-controller -n ingress-nginx \
  --type='json' \
  -p='[
    {"op": "add", "path": "/spec/template/spec/containers/0/ports/0/hostPort", "value": 80},
    {"op": "add", "path": "/spec/template/spec/containers/0/ports/1/hostPort", "value": 443}
  ]'

# Wait for rollout after patch
sudo kubectl --kubeconfig="$KUBECONFIG" rollout status deployment ingress-nginx-controller -n ingress-nginx --timeout=120s

echo -e "${GREEN}Part 2 bootstrap complete. Test with:${RESET}"
echo "  curl -H 'Host: app1.com' http://192.168.56.110"
echo "  curl -H 'Host: app2.com' http://192.168.56.110"
echo "  curl http://192.168.56.110"
