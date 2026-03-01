# Part 2: K3s + 3 apps + Ingress (Traefik)
#
# NOTE: curl/kubectl commands must be run from a regular terminal (iTerm2,
# Terminal.app), NOT from Cursor's integrated terminal (sandbox blocks
# network access to VMs).

# Automatically set KUBECONFIG for all kubectl commands
export KUBECONFIG := $(shell pwd)/k3s.yaml

up:
	vagrant up

halt:
	vagrant halt

destroy:
	vagrant destroy -f
	rm -rf .vagrant

ssh:
	vagrant ssh

re: destroy up

test:
	@echo "=== app1.com -> app one ==="
	@curl -s -H "Host: app1.com" http://192.168.56.110
	@echo ""
	@echo "=== app2.com -> app two ==="
	@curl -s -H "Host: app2.com" http://192.168.56.110
	@echo ""
	@echo "=== default -> app three ==="
	@curl -s http://192.168.56.110

# kubectl commands (KUBECONFIG is set automatically above)
ingress:
	kubectl get ingress -o wide
	kubectl describe ingress app-ingress

deployments:
	kubectl get deployments -o wide

pods:
	kubectl get pods -o wide

services:
	kubectl get services -o wide

nodes:
	kubectl get nodes -o wide

all: nodes deployments pods services ingress

.PHONY: up halt destroy ssh re test ingress deployments pods services nodes all
