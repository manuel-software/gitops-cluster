# Part 3: K3d and Argo CD

K3s running in Docker (K3d) with GitOps continuous deployment via Argo CD.

## Requirements

- Docker
- kubectl
- K3d
- A public GitHub repository with Kubernetes manifests (deployment.yaml, service.yaml, ingress.yaml)

All tools are installed by `make install`.

## Setup

```bash
cd p3

# Option A: run everything at once
make setup

# Option B: run step by step
make install     # Install Docker, kubectl, K3d (sudo required)
make cluster     # Create K3d cluster
make argocd      # Install Argo CD
make dev         # Create dev namespace
```

## Access Argo CD UI

```bash
make forward     # Start port-forward (keep running)
make password    # Get admin password
```

Then open https://localhost:8081 in your browser.
- Username: `admin`
- Password: output from `make password`

## Configure Argo CD

In the Argo CD UI:
1. Click "New App"
2. Application Name: your choice (e.g., `iot-app`)
3. Project: `default`
4. Sync Policy: `Automatic`
5. Repository URL: your public GitHub repo URL
6. Path: path to the directory containing deployment.yaml
7. Cluster URL: `https://kubernetes.default.svc`
8. Namespace: `dev`
9. Click "Create"

## Test the App

```bash
curl http://localhost:8888/
# Should return: {"status":"ok", "message": "v1"}
```

## Update v1 → v2 (Defense Demo)

1. Edit `deployment.yaml` in your GitHub repo
2. Change `image: wil42/playground:v1` to `image: wil42/playground:v2`
3. Commit and push
4. Watch Argo CD UI sync (or click Refresh → Sync)
5. Verify: `curl http://localhost:8888/` returns v2

## Useful Commands

```bash
make namespaces    # Show argocd + dev namespaces
make argocd_pods   # Argo CD pods status
make pods          # App pods in dev namespace
make dev_all       # All resources in dev
make deployments   # Deployment details
make clean         # Delete cluster
make re            # Delete and recreate everything
```
