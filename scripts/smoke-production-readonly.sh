#!/usr/bin/env bash
# Read-only production smoke test. No credentials or clinical record writes.
set -euo pipefail
base="${1:-https://app.nervehealthsystems.com}"
base="${base%/}"
check() {
  local route="$1" expected="$2" actual
  actual="$(curl --silent --show-error --max-time 15 --output /dev/null --write-out '%{http_code}' "$base$route" || true)"
  if [[ "$actual" != "$expected" ]]; then
    echo "FAIL $route expected=$expected actual=$actual" >&2
    return 1
  fi
  echo "PASS $route HTTP $expected"
}
check "/api/nerve/health" 200
check "/autonomous-login" 200
check "/autonomous-register" 200
check "/autonomous-dashboard" 200
check "/autonomous-dashboard/agenda" 200
check "/autonomous-dashboard/pacientes" 200
check "/autonomous-dashboard/expedientes" 200
check "/autonomous-dashboard/recetas" 200
check "/autonomous-clinic" 200
check "/legal/privacidad" 200
check "/legal/terminos" 200
check "/api/nerve/plan" 401
check "/api/nerve/patients" 401
check "/api/nerve/records" 401
check "/api/nerve/clinic/dashboard" 401
check "/api/nerve/team" 401
check "/api/checkout" 404
echo "PASS all read-only smoke checks"
