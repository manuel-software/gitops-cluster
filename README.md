# kubernetes lab

Three small Kubernetes clusters, one per folder:

- **p1/**: two Vagrant VMs on a private network, a K3s server and a worker that joins it with a token
- **p2/**: K3s on one VM with three apps behind a Traefik Ingress, picked by the Host header (app two runs three replicas)
- **p3/**: k3d in Docker with Argo CD, which deploys `p3/confs` from this repository and rolls out a new version when a commit changes the image tag

**Docs:** https://mlrcbsousa.github.io/gitops-cluster/ · **Explorer:** https://mlrcbsousa.github.io/gitops-cluster/demo/ (every step, with the manifest line behind it)

## Run

```sh
cd p1 && make up                     # two VMs
cd p2 && make up && make test        # three apps, one IP
cd p3 && sudo bash scripts/install.sh && bash scripts/setup-cluster.sh && bash scripts/setup-argocd.sh
```

Parts 2 and 3 also run without VMs on k3d, as CI does: `make test` (needs docker, k3d, kubectl).

## Docs

`docs/` holds the pages (glossary, prerequisites, one page per part, questions); `make docs` builds the site and `make help` lists every target.

Team project by [mlrcbsousa](https://github.com/mlrcbsousa) and [MVPee](https://github.com/MVPee). Personal learning project.

## AI usage

An AI assistant helped write the docs site, the cluster explorer, the cluster tests and the explanations in the docs.
