#!/bin/bash
# macOS (Darwin) installer for Part 3 prerequisites.
# Separate from install.sh (Linux) so it doesn't touch colleague's work.
#
# Installs: Docker Desktop, kubectl, K3d via Homebrew.
# Usage: bash scripts/install-darwin.sh
#
# Why Docker Desktop and not just Docker?
# macOS has no Linux kernel, so Docker can't run natively. Docker Desktop
# bundles a hidden Linux VM (using Apple's Virtualization framework) that
# runs the Docker daemon. The CLI on your Mac talks to Docker inside that VM.

set -euo pipefail

GREEN='\033[0;32m'
RED='\033[0;31m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo_success() { echo -e "${GREEN}✓ $1${NC}"; }
echo_error() { echo -e "${RED}✗ $1${NC}"; exit 1; }
echo_info() { echo -e "${BLUE}ℹ $1${NC}"; }
echo_warn() { echo -e "${YELLOW}⚠ $1${NC}"; }

echo ""
echo "=========================================="
echo " macOS Install (Darwin)"
echo "=========================================="
echo ""

# Check Homebrew
if ! command -v brew &> /dev/null; then
    echo_error "Homebrew not found. Install it: https://brew.sh"
fi
echo_success "Homebrew found"

# Install Docker Desktop if not present
if ! command -v docker &> /dev/null; then
    echo_info "Docker not found. Installing Docker Desktop via Homebrew..."
    brew install --cask docker
    echo_success "Docker Desktop installed"
    echo_warn "Opening Docker Desktop — wait for it to finish starting before continuing."
    open -a Docker
    echo_info "Waiting for Docker to start (this can take 30-60 seconds on first launch)..."
    while ! docker info &> /dev/null 2>&1; do
        sleep 3
    done
    echo_success "Docker is running"
else
    if ! docker info &> /dev/null 2>&1; then
        echo_warn "Docker is installed but not running. Starting Docker Desktop..."
        open -a Docker
        echo_info "Waiting for Docker to start..."
        while ! docker info &> /dev/null 2>&1; do
            sleep 3
        done
    fi
    echo_success "Docker is running"
fi

# Install kubectl
echo_info "Installing kubectl..."
if command -v kubectl &> /dev/null; then
    echo_success "kubectl already installed"
else
    brew install kubectl
    echo_success "kubectl installed"
fi

# Install k3d
echo_info "Installing k3d..."
if command -v k3d &> /dev/null; then
    echo_success "k3d already installed"
else
    brew install k3d
    echo_success "k3d installed"
fi

echo ""
echo "=========================================="
echo " Installation complete!"
echo "=========================================="
echo ""
echo_info "Versions:"
echo "  Docker:  $(docker --version)"
echo "  kubectl: $(kubectl version --client --short 2>/dev/null || kubectl version --client 2>&1 | head -1)"
echo "  k3d:     $(k3d version 2>&1 | head -1)"
echo ""
echo_info "Next: make cluster"
echo ""
