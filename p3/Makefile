# Part 3: K3d + Argo CD (GitOps)
#
# Run scripts in order: install → cluster → argocd → dev
# Then configure Argo CD via UI to watch your GitHub repo.

CLUSTER_NAME = iot-cluster

# ── Setup (run these in order) ───────────────────────────────────────────────

# Step 1: Install Docker, kubectl, K3d
# Linux (school machines): uses apt-get, requires sudo
install:
	sudo bash scripts/install.sh

# macOS (Apple Silicon): uses Homebrew, requires Docker Desktop running
install-mac:
	bash scripts/install-darwin.sh

# Step 2: Create the K3d cluster (K3s inside Docker containers)
cluster:
	bash scripts/setup-cluster.sh

# Step 3: Install Argo CD into the argocd namespace
argocd:
	bash scripts/setup-argocd.sh

# Step 4: Create the dev namespace for the application
dev:
	bash scripts/setup-dev.sh

# Run all setup steps in order (Linux)
setup: install cluster argocd dev

# Run all setup steps in order (macOS)
setup-mac: install-mac cluster argocd dev

# ── Argo CD access ──────────────────────────────────────────────────────────

# Port-forward Argo CD UI to https://localhost:8081
# (ClusterIP service, not reachable without this tunnel)
# Press Ctrl+C to stop
forward:
	kubectl port-forward -n argocd svc/argocd-server 8081:443

# Print the Argo CD admin password (stored as a Kubernetes Secret, base64-encoded)
password:
	@echo "Username: admin"
	@echo -n "Password: "
	@kubectl -n argocd get secret argocd-initial-admin-secret \
		-o jsonpath="{.data.password}" | base64 -d
	@echo ""

# ── kubectl commands ─────────────────────────────────────────────────────────

# Show both namespaces (argocd + dev) — evaluator will ask for this
namespaces:
	kubectl get ns

# Show Argo CD pods (should all be Running)
argocd_pods:
	kubectl get pods -n argocd

# Show app pods in dev namespace
pods:
	kubectl get pods -n dev -o wide

# Show all resources in dev namespace
dev_all:
	kubectl get all -n dev

# Show app deployment details
deployments:
	kubectl get deployments -n dev -o wide

# Show services in dev namespace
services:
	kubectl get services -n dev -o wide

# ── Cluster management ──────────────────────────────────────────────────────

# Delete and recreate the cluster (fresh start)
clean:
	k3d cluster delete $(CLUSTER_NAME)

re: clean cluster argocd dev

.PHONY: install install-mac cluster argocd dev setup setup-mac forward password namespaces argocd_pods pods dev_all deployments services clean re
