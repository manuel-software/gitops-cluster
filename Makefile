# Three Kubernetes clusters (see p1/, p2/, p3/), their tests, and the docs site.

test: ## parts 2 and 3 on k3d (needs docker, k3d, kubectl)
	sh tests/p2.sh
	sh tests/p3.sh

lint: ## shellcheck every script
	shellcheck -S warning p1/scripts/*.sh p2/scripts/*.sh p3/scripts/*.sh
	shellcheck -s sh tests/*.sh

web: ## the cluster explorer (web/dist)
	cd web && npm ci && npm run build

docs: web ## docs site in site/ (explorer at /demo/)
	cd website && npm ci && npm run build
	rm -rf site && cp -r website/out site

docs-serve: web ## live-reload docs at http://localhost:3000
	cd website && npm ci && npm run dev

e2e: docs ## Playwright on the built site (SITE_URL=... for the live one)
	cd web && npx playwright test

help: ## list targets
	@grep -E '^[a-z0-9_-]+:.*##' Makefile | sed 's/:.*##/\t/' | expand -t 12

.PHONY: test lint web docs docs-serve e2e help
