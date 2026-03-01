# Part 3: K3d and Argo CD

GitOps-based continuous deployment.

---

## What You're Building

```
┌─────────────────────────────────────────────────────────┐
│                         K3d Cluster                     │
│                                                         │
│  ┌──────────────┐         ┌──────────────────────┐     │
│  │   Argo CD    │ watches │   GitHub Repository  │     │
│  │  (argocd ns) │◄────────│   (deployment.yaml)  │     │
│  └──────┬───────┘         └──────────────────────┘     │
│         │ deploys                                       │
│         ▼                                               │
│  ┌──────────────┐                                      │
│  │   Your App   │                                      │
│  │   (dev ns)   │                                      │
│  └──────────────┘                                      │
└─────────────────────────────────────────────────────────┘
```

---

## Key Differences from Part 1/2

| Aspect | Part 1/2 | Part 3 |
|--------|----------|--------|
| Virtualization | Vagrant + VirtualBox | Docker + K3d |
| Cluster | K3s on VMs | K3s in containers |
| Deployment | Manual `kubectl apply` | Automatic via Argo CD |

---

## Concepts Introduced

### K3d vs K3s
<!-- TODO: Explain the difference -->

### Namespace
<!-- TODO: Explain what namespaces are -->

### GitOps
<!-- TODO: Explain the GitOps concept -->

### Argo CD
<!-- TODO: Explain what Argo CD does -->

---

## Understanding Check

### Question 1:
> What's the difference between K3s and K3d?

### Question 2:
> What is a namespace and why do we have two (argocd, dev)?

### Question 3:
> What is GitOps? Why is it useful?

### Question 4:
> If I push a change to GitHub, what happens automatically?

### Question 5:
> What's the difference between v1 and v2 of the application?

---

## Commands You Should Know

```bash
# Check namespaces
kubectl get ns

# Check pods in dev namespace
kubectl get pods -n dev

# Check pods in argocd namespace
kubectl get pods -n argocd

# Access Argo CD UI
# (get password, port-forward, etc.)
```

---

## What the Evaluator Will Check

<!-- TODO: List from correction -->
