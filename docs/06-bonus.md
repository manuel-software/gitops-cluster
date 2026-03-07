# Bonus: GitLab in the Cluster

Replace GitHub with a local GitLab instance running inside the K3d cluster.

---

## What the Subject Requires

From the subject (Chapter V):

> Add Gitlab to the lab you completed in Part 3.
> - Your Gitlab instance must run locally.
> - Configure Gitlab to make it work with your cluster.
> - Create a dedicated namespace named `gitlab`.
> - Everything you did in Part 3 must work with your local Gitlab.

The folder must be named `bonus/` at the root of the repository.

---

## What You're Building

```
┌────────────────────────────────────────────────────────────────────┐
│                         K3d Cluster                                │
│                                                                    │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────────────┐  │
│  │   argocd ns  │    │  gitlab ns   │    │      dev ns          │  │
│  │              │    │              │    │                      │  │
│  │  Argo CD     │◄───│  GitLab CE   │    │  Your app (v1/v2)    │  │
│  │              │    │  (local)     │    │  Deployed by ArgoCD  │  │
│  └──────┬───────┘    └──────────────┘    └──────────────────────┘  │
│         │                                         ▲                │
│         │            watches local GitLab         │                │
│         └─────────────────────────────────────────┘                │
└────────────────────────────────────────────────────────────────────┘
```

Key difference from Part 3: Argo CD watches a **local GitLab** repo instead
of a public GitHub repo. Everything stays inside the cluster.

---

## Core Concepts

### GitLab CE (Community Edition)

A self-hosted Git platform (like GitHub, but you run it yourself). Provides
Git repos, CI/CD pipelines, issue tracking, etc. The "CE" version is free
and open-source.

### Helm

A package manager for Kubernetes. Instead of writing dozens of YAML files
manually, you install a "chart" (a pre-made package) with one command.
GitLab's official Helm chart handles all the complex setup.

The subject hints at this: "helm could be useful here."

```bash
helm install gitlab gitlab/gitlab ...
```

### Why This is Complex

GitLab is a heavy application. It needs:
- A PostgreSQL database
- A Redis cache
- Object storage (MinIO or similar)
- TLS certificates
- A lot of RAM (minimum ~4GB for the cluster)

The Helm chart handles all of this, but configuration is involved.

---

## High-Level Steps

1. **Install Helm** on the host
2. **Create the `gitlab` namespace** in the K3d cluster
3. **Install GitLab via Helm** into the `gitlab` namespace
4. **Wait for GitLab to be ready** (can take 5-10 minutes)
5. **Access GitLab UI** (port-forward or Ingress)
6. **Create a repo in GitLab** with the same deployment manifests from Part 3
7. **Reconfigure Argo CD** to watch the local GitLab repo instead of GitHub
8. **Demo**: Push a change in local GitLab → Argo CD syncs → app updates

---

## Key Differences from Part 3

| Aspect | Part 3 | Bonus |
|--------|--------|-------|
| Git hosting | GitHub (public, external) | GitLab (local, in-cluster) |
| Namespaces | `argocd`, `dev` | `argocd`, `dev`, `gitlab` |
| Package management | `kubectl apply -f URL` | Helm chart |
| Complexity | Moderate | High (GitLab is heavy) |

---

## What the Evaluator Will Check

1. **Three namespaces**: `argocd`, `dev`, `gitlab` (`kubectl get ns`)
2. **GitLab is running** locally in the cluster (`kubectl get pods -n gitlab`)
3. **GitLab UI** is accessible
4. **Argo CD** is configured to watch the local GitLab repo (not GitHub)
5. **Update demo**: Change version in local GitLab repo → Argo CD syncs → app updates
6. Everything from Part 3 still works, but with local GitLab

---

## Useful Links

- [GitLab Helm Chart](https://docs.gitlab.com/charts/)
- [Helm Documentation](https://helm.sh/docs/)
- [GitLab CE Docker image](https://hub.docker.com/r/gitlab/gitlab-ce)
