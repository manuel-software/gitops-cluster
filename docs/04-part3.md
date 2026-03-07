# Part 3: K3d and Argo CD

GitOps-based continuous deployment using K3d and Argo CD.

---

## What You're Building

```
┌────────────────────────────────────────────────────────────────┐
│                     Your Machine (no VMs!)                     │
│                                                                │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │                 K3d Cluster (Docker)                      │  │
│  │                                                          │  │
│  │  ┌──────────────────────┐    ┌───────────────────────┐   │  │
│  │  │   argocd namespace   │    │    dev namespace      │   │  │
│  │  │                      │    │                       │   │  │
│  │  │  Argo CD server      │    │  Your app (v1 or v2)  │   │  │
│  │  │  Argo CD repo-server │    │  Deployed by Argo CD  │   │  │
│  │  │  Argo CD controller  │    │                       │   │  │
│  │  └──────────┬───────────┘    └───────────────────────┘   │  │
│  │             │                          ▲                  │  │
│  │             │  watches & deploys       │                  │  │
│  │             └──────────────────────────┘                  │  │
│  └──────────────────────────────────────────────────────────┘  │
│                          │                                     │
│                          │ watches (polls every ~3 min)        │
│                          ▼                                     │
│                 ┌─────────────────┐                            │
│                 │ GitHub Repository│                            │
│                 │ (K8s manifests) │                            │
│                 └─────────────────┘                            │
└────────────────────────────────────────────────────────────────┘
```

---

## Key Differences from Part 1 and Part 2

| Aspect | Part 1/2 | Part 3 |
|--------|----------|--------|
| Virtualization | Vagrant + VirtualBox (VMs) | Docker + K3d (containers acting as nodes) |
| Cluster | K3s on VMs (minutes to start) | K3s in Docker containers (seconds to start) |
| Deployment | Manual `kubectl apply -f` | Automatic via Argo CD (GitOps) |
| Config management | Files on VM via synced folder | Git repository (source of truth) |

---

## Key Files

- `scripts/install.sh` — Installs Docker, kubectl, and K3d on the host
- `scripts/setup-cluster.sh` — Creates the K3d cluster
- `scripts/setup-argocd.sh` — Installs Argo CD into the cluster
- `scripts/setup-dev.sh` — Creates the `dev` namespace
- `confs/deployment.yaml` — App Deployment (image: v1 or v2)
- `confs/service.yaml` — App Service
- `confs/ingress.yaml` — App Ingress

---

## Core Concepts

### K3d vs K3s

| | K3s (Part 1/2) | K3d (Part 3) |
|---|---|---|
| Runs inside | VMs (VirtualBox) | Docker containers |
| Needs | Vagrant + VirtualBox | Docker only |
| Startup time | Minutes | Seconds |
| Use case | Production-like, edge | Development, testing, CI/CD |

K3d creates Docker containers that each pretend to be a K3s node. From
Kubernetes' perspective, it looks exactly like a normal cluster. But under
the hood, each "node" is just a Docker container, not a full VM.

```
Part 1/2:  Your Mac → VirtualBox → VM → K3s
Part 3:    Your Mac → Docker → Container → K3s
```

### Why Docker is needed

K3d runs K3s inside Docker containers. Docker is the engine that creates and
manages those containers. The `install.sh` script adds the user to the Docker
group (`usermod -aG docker`) so you can run Docker commands without `sudo`.
K3d uses Docker under the hood, so without this permission, `k3d cluster create`
would fail.

### Port Mapping in K3d

In Part 2: apps are accessible at `http://192.168.56.110` (the VM's IP, port 80).
In Part 3: there's no VM. Apps are accessible at `http://localhost:8080`.

`--port "8080:80@loadbalancer"` means: map port 8080 on your Mac to port 80
inside the cluster's load balancer (where Traefik listens). So your Mac's
port 8080 → cluster port 80 → Traefik → Service → Pod.

### Why no flannel-iface, bind-address, etc.?

K3d handles all networking internally. In Part 2, the VM had multiple network
interfaces (NAT + private) and we had to tell K3s which one to use. K3d creates
its own isolated Docker network — K3s inside the container only sees one
network, so there's no ambiguity. K3d abstracts away all that complexity.

### Namespace

A namespace is a way to partition a single cluster into virtual sub-clusters.
Like folders on a filesystem — resources in different namespaces are isolated
from each other by default.

Part 3 uses two namespaces:
- **`argocd`**: Contains Argo CD itself (the GitOps controller)
- **`dev`**: Contains your application (deployed BY Argo CD)

This separation keeps the tooling (Argo CD) and the application (your app)
in different "rooms." You can have resources with the same name in different
namespaces without conflicts.

The `-n` flag in kubectl specifies which namespace to work in:
```bash
kubectl get pods -n argocd    # Argo CD pods
kubectl get pods -n dev       # Your app pods
kubectl get ns                # List all namespaces
```

### Kubernetes Secrets

A Secret is a Kubernetes resource for storing sensitive data (passwords, tokens,
API keys). When Argo CD is installed, it auto-generates an admin password and
stores it in a Secret called `argocd-initial-admin-secret`.

Secrets store values as base64-encoded strings. Base64 is NOT encryption — it's
just encoding to handle binary/special characters in YAML. Anyone with cluster
access can decode it. The retrieval command:
```bash
kubectl -n argocd get secret argocd-initial-admin-secret \
  -o jsonpath="{.data.password}" | base64 -d
```
This says: get the Secret, extract the `password` field, decode from base64.

### Port-Forward (kubectl port-forward)

Argo CD's web UI runs as a ClusterIP Service (only reachable inside the cluster).
Your Mac is not inside the cluster. `kubectl port-forward` creates a temporary
tunnel:

```
Your Mac:8081  →  tunnel through kubectl  →  cluster:argocd-server:443
```

So `https://localhost:8081` on your Mac reaches the Argo CD UI through this
tunnel. Without port-forward, you'd have no way to access ClusterIP services
from outside the cluster.

### GitOps

A deployment approach where **Git is the single source of truth**:

1. All your Kubernetes manifests (YAML files) live in a Git repository
2. A tool (Argo CD) watches that repository
3. When you push a change (e.g., update image from `v1` to `v2`), Argo CD
   detects it and automatically updates the running application
4. The cluster state always matches what's in Git

**Why is this better than manual `kubectl apply` (Part 2 style)?**
- **Audit trail**: Every change is a Git commit (who changed what, when, why)
- **Rollback**: Just `git revert` to undo a deployment
- **No direct cluster access needed**: Developers push to Git, never need kubectl
- **Consistency**: Cluster always matches Git — no mystery manual changes

**Traditional** deployment: developer runs `kubectl apply` manually.
**GitOps** deployment: developer pushes to Git, Argo CD applies automatically.

### Argo CD

A GitOps tool for Kubernetes. It has three main components:

1. **API Server**: Provides the web UI and REST API
2. **Repo Server**: Clones and reads Git repositories
3. **Application Controller**: Watches the cluster state and compares it to Git

**How it works:**
1. You tell Argo CD: "Watch this Git repo, deploy into this namespace"
2. Argo CD clones the repo and reads the Kubernetes manifests
3. It applies them to the cluster (creates Deployments, Services, etc.)
4. It polls the repo every ~3 minutes for changes
5. When a change is detected (e.g. image tag v1 → v2), it re-applies

**If Argo CD crashes**: Your app keeps running. Argo CD manages deployments,
not the running apps. The pods are managed by their Deployment. You just lose
the automatic Git sync until Argo CD is fixed.

### Continuous Deployment (CD)

The "CD" in CI/CD. Changes that pass tests are automatically deployed:

1. You push a change to the Git repo (e.g., `image: v1` → `image: v2`)
2. Argo CD detects the change
3. Argo CD applies the new manifest
4. Kubernetes performs a **rolling update**: new v2 pods start, old v1 pods
   terminate one by one (zero downtime)

No manual commands needed.

---

## How Part 3 Works Step by Step

### Step 1: install.sh

Installs prerequisite tools on the host:
- **Docker**: Engine for running containers (K3d needs it)
- **kubectl**: CLI for talking to the cluster
- **K3d**: Creates K3s clusters inside Docker containers

### Step 2: setup-cluster.sh

Creates a K3d cluster:
```bash
k3d cluster create iot-cluster \
  --api-port 6550 \                          # K8s API at localhost:6550
  --port "8080:80@loadbalancer" \             # HTTP: localhost:8080 → cluster:80
  --port "8443:443@loadbalancer" \            # HTTPS: localhost:8443 → cluster:443
  --servers 1 \                               # 1 server node (in a container)
  --agents 0                                  # Server does both roles
```

### Step 3: setup-argocd.sh

1. Creates the `argocd` namespace
2. Installs Argo CD from the official manifest (`kubectl apply -n argocd -f URL`)
3. Waits for the Argo CD server to be ready
4. Prints the admin password and port-forward command

### Step 4: setup-dev.sh

Creates the `dev` namespace where your application will be deployed.

### Step 5: Configure Argo CD Application

Tell Argo CD to watch a GitHub repo and deploy into the `dev` namespace.
Done via the UI or CLI. Argo CD then reads and applies the confs/ YAML files.

### Step 6: Update and watch (the defense demo)

1. Edit `deployment.yaml` in the **Git repository** (not locally on the cluster!)
2. Change `image: mvan-pee/iot-app:v1` to `image: mvan-pee/iot-app:v2`
3. Commit and push
4. Argo CD detects the diff and rolls out the new version

---

## The confs/ Files

### deployment.yaml

Same Deployment concept as Part 2, with additional production-ready fields:

- **`namespace: dev`**: Deployed into the `dev` namespace (not `default`)
- **`imagePullPolicy: Always`**: Always pull latest image (important for GitOps)
- **`resources`**: CPU/memory limits.
  - `requests` = minimum guaranteed (scheduler uses this to place the pod)
  - `limits` = maximum allowed (pod gets killed if it exceeds memory limit)
- **`livenessProbe`**: K8s hits `/health` every 10s. If it fails 3 times, K8s
  **restarts** the container. "Are you alive?"
- **`readinessProbe`**: Similar, but controls traffic. If it fails, the Service
  **stops routing** to that pod (but doesn't restart it). "Are you ready to serve?"

Liveness restarts the container. Readiness removes it from the load balancer.

### service.yaml

Same as Part 2 — a ClusterIP Service giving the pods a stable address.
Port 8888 on both sides (same port on Service and pod here).

### ingress.yaml

Routes HTTP traffic to the Service. No host-based routing (just a catch-all
path `/`), since there's only one app. The `ssl-redirect: "false"` annotation
disables automatic HTTPS redirect.

---

## Understanding Check (with answers)

### Q: What's the difference between K3s and K3d?
K3s runs in VMs (or bare metal). K3d runs K3s inside Docker containers.
Same Kubernetes API, different runtime. K3d is lighter and faster (seconds).

### Q: What is a namespace and why two?
A namespace partitions the cluster. `argocd` holds the GitOps tool, `dev` holds
the app. Separation prevents interference and allows same-named resources.

### Q: What is a Secret in Kubernetes?
A resource for storing sensitive data (passwords, tokens). Values are
base64-encoded (not encrypted). Anyone with cluster access can decode them.

### Q: What does `kubectl port-forward` do?
Creates a tunnel from your Mac to a ClusterIP Service inside the cluster.
Needed because ClusterIP is only reachable from inside the cluster.

### Q: What is GitOps?
Git is the single source of truth. Push changes to Git, Argo CD applies them
automatically. Benefits: audit trail, rollback, automation, consistency.

### Q: If Argo CD crashes, does the app stop?
No. The app runs independently. You just lose automatic Git sync.

### Q: Walk me through updating v1 to v2.
1. Edit `deployment.yaml` in the Git repo (change image tag)
2. Commit and push to GitHub
3. Argo CD detects the change (~3 min or manual refresh)
4. Argo CD syncs: Kubernetes rolls out new pods (v2), terminates old (v1)
5. `curl http://localhost:8888/` returns v2 response

### Q: What is a rolling update?
When a Deployment's image changes, Kubernetes creates new pods (v2), waits for
readiness, then terminates old pods (v1) one by one. Zero downtime.

### Q: What is `imagePullPolicy: Always`?
Forces Kubernetes to pull the image from the registry every time, even if it
already has a cached copy. Important for GitOps — ensures the right version.

### Q: What is the difference between livenessProbe and readinessProbe?
Liveness: "Are you alive?" Failure → restart the container.
Readiness: "Can you serve traffic?" Failure → stop sending requests to it.

---

## Commands You Should Know

```bash
# Cluster management (K3d)
k3d cluster list                    # List clusters
k3d cluster create <name>          # Create cluster
k3d cluster delete <name>          # Delete cluster

# Namespace operations
kubectl get ns                      # List namespaces
kubectl get pods -n argocd          # Argo CD pods
kubectl get pods -n dev             # App pods
kubectl get all -n dev              # All resources in dev

# Argo CD
kubectl port-forward -n argocd svc/argocd-server 8081:443  # Access UI
kubectl -n argocd get secret argocd-initial-admin-secret \
  -o jsonpath="{.data.password}" | base64 -d               # Get password

# Verify deployment
kubectl get deployments -n dev      # Check app deployment
kubectl describe deployment -n dev  # Detailed view
kubectl logs -n dev <pod-name>      # Check app logs

# Test the app
curl http://localhost:8888/         # Should return v1 or v2 response
```

---

## What the Evaluator Will Check

1. **K3d is installed** and a cluster is running (not K3s on a VM)
2. **Two namespaces exist**: `argocd` and `dev` (`kubectl get ns`)
3. **Argo CD is running** in the `argocd` namespace (`kubectl get pods -n argocd`)
4. **An application is deployed** in the `dev` namespace (`kubectl get pods -n dev`)
5. **Argo CD UI** is accessible and shows the application
6. **Update demo**: Change the image version in the Git repo (v1 → v2),
   show Argo CD detecting it, and verify the app returns the new version
7. You can **explain**: What is GitOps? What is Argo CD? What is K3d?
   What is continuous integration/deployment?
