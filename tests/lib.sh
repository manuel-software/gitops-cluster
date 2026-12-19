# Shared helpers for the cluster tests: pass/fail counters and a k3d cluster
# that is deleted on exit. Needs docker, k3d and kubectl.
PASS=0
FAIL=0
ok()   { PASS=$((PASS + 1)); printf '  ok    %s\n' "$1"; }
bad()  { FAIL=$((FAIL + 1)); printf '  FAIL  %s\n' "$1"; }
# expect NAME ACTUAL WANTED: pass when ACTUAL contains WANTED
expect() {
  case "$2" in
    *"$3"*) ok "$1" ;;
    *) bad "$1 (wanted '$3', got '$(printf '%s' "$2" | head -c 200)')" ;;
  esac
}
# retry N CMD...: run CMD until it succeeds, up to N times 5 s apart
retry() {
  n=$1; shift
  for _ in $(seq "$n"); do "$@" && return 0; sleep 5; done
  return 1
}
finish() {
  printf '\n%d passed, %d failed\n' "$PASS" "$FAIL"
  [ "$FAIL" -eq 0 ]
}
cluster() {
  CLUSTER=$1; shift
  k3d cluster delete "$CLUSTER" >/dev/null 2>&1 || true
  k3d cluster create "$CLUSTER" --wait "$@" >/dev/null
  trap 'k3d cluster delete "$CLUSTER" >/dev/null 2>&1 || true' EXIT
}
