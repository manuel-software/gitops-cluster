# Part 2: K3s and three simple applications

One VM running K3s in server mode with 3 web apps and host-based Ingress routing.

## Requirements

- Vagrant + VirtualBox
- Hostname: your 42 login + `S` (default in Vagrantfile: `msousaS` — change if needed)
- VM IP: `192.168.56.110`

## Layout

- `Vagrantfile` — single VM definition
- `scripts/bootstrap.sh` — installs K3s (Traefik disabled), NGINX Ingress, deploys apps and Ingress
- `confs/apps.yaml` — 3 Deployments + 3 Services (app-two has 3 replicas)
- `confs/ingress.yaml` — host-based routing: app1.com → app1, app2.com → app2, default → app3

## Usage

```bash
cd p2
make up
# Wait for provisioning to finish, then test:
make test
```

Or manually:

```bash
vagrant up
curl -H "Host: app1.com" http://192.168.56.110   # app one
curl -H "Host: app2.com" http://192.168.56.110   # app two (3 replicas)
curl http://192.168.56.110                        # app three (default)
```

## Defense: show Ingress

From host (after `vagrant up`; run from `p2` directory):

```bash
export KUBECONFIG=$(pwd)/k3s.yaml
kubectl get ingress
kubectl describe ingress app-ingress
```

Or from inside the VM:

```bash
vagrant ssh
sudo kubectl get ingress
sudo kubectl describe ingress app-ingress
```

## Optional: use kubectl from host

After `vagrant up`, `p2/k3s.yaml` is written with server `192.168.56.110`. From host:

```bash
cd p2
export KUBECONFIG=$(pwd)/k3s.yaml
kubectl get nodes
kubectl get deployments
kubectl get pods
```
