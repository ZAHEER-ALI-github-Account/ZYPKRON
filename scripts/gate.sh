#!/usr/bin/env bash
# Runs every check. Independent parts run at the same time. The browser tests need the whole processor, so they come last.
out=$(mktemp -d)
step() { local n=$1; shift; "$@" >"$out/$n" 2>&1; echo "exit $?" >>"$out/$n"; }
step lint npx eslint . &
step unit npx vitest run &
step build npx next build &
wait
step e2e npx playwright test --reporter=list
fail=0
for n in lint build unit e2e; do
  echo "== $n"; tail -n "${LINES_EACH:-14}" "$out/$n"
  tail -n 1 "$out/$n" | grep -qx "exit 0" || fail=1
done
exit $fail
