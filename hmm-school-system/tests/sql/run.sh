#!/usr/bin/env bash
# Runs every tests/sql/*.test.sql on a fresh scratch database built from supabase/migrations.
# Needs a local PostgreSQL where this user may create databases (psql, createdb, dropdb on the PATH).
#   bash tests/sql/run.sh
# Any failed assertion stops the run with an error message and a non-zero exit code.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
DB="hmm_sql_test_$$"
ERR="$(mktemp)"
cleanup() { dropdb --if-exists "$DB" >/dev/null 2>&1 || true; rm -f "$ERR"; }
trap cleanup EXIT
createdb "$DB"
psql -q -v ON_ERROR_STOP=1 -d "$DB" -f "$HERE/stub.sql" >/dev/null
for f in "$ROOT"/supabase/migrations/*.sql; do
  psql -q -v ON_ERROR_STOP=1 -d "$DB" -f "$f" >/dev/null 2>"$ERR" || { echo "MIGRATION FAILED: $(basename "$f")"; cat "$ERR"; exit 1; }
done
status=0
for t in "$HERE"/*.test.sql; do
  if psql -q -v ON_ERROR_STOP=1 -d "$DB" -f "$t" >/dev/null 2>"$ERR"; then
    echo "PASS  $(basename "$t")"
  else
    echo "FAIL  $(basename "$t")"; cat "$ERR"; status=1
  fi
done
exit $status
