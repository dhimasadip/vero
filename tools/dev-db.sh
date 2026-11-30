#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "$0")/.."
root="$PWD/.local"
pg_bin="$(pg_config --bindir)"
mkdir -p "$root/run"
chmod 700 "$root/run"
if [[ ! -f "$root/pgdata/PG_VERSION" ]]; then
  "$pg_bin/initdb" -D "$root/pgdata" -A trust --no-locale -E UTF8 > "$root/initdb.log"
fi
if ! "$pg_bin/pg_ctl" -D "$root/pgdata" status > /dev/null; then
  "$pg_bin/pg_ctl" -D "$root/pgdata" -l "$root/postgres.log" -o "-c listen_addresses='' -p 55447 -k '$root/run'" -w start >&2
fi
if ! "$pg_bin/psql" -h "$root/run" -p 55447 -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='vero'" | grep -qx 1; then
  "$pg_bin/createdb" -h "$root/run" -p 55447 vero
fi
printf 'postgresql:///vero?host=%s&port=55447\n' "$root/run"

