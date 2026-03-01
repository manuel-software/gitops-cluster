# Part 2: K3s + 3 apps + Ingress

up:
	vagrant up

halt:
	vagrant halt

destroy:
	vagrant destroy -f

ssh:
	vagrant ssh

# Test routing (run from host; VM must be up)
test:
	@echo "=== app1.com -> app one ==="
	@curl -s -H "Host: app1.com" http://192.168.56.110 | head -5
	@echo ""
	@echo "=== app2.com -> app two ==="
	@curl -s -H "Host: app2.com" http://192.168.56.110 | head -5
	@echo ""
	@echo "=== default -> app three ==="
	@curl -s http://192.168.56.110 | head -5

# Use kubeconfig from VM (after vagrant up, from host)
# export KUBECONFIG=$(pwd)/k3s.yaml
k_ingress:
	kubectl get ingress -o wide
	kubectl describe ingress app-ingress

k_deployments:
	kubectl get deployments -o wide

k_pods:
	kubectl get pods -o wide

k_services:
	kubectl get services -o wide

k_nodes:
	kubectl get nodes -o wide
