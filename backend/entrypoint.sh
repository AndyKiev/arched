#!/bin/bash
set -e

echo "Generating keys..."
bash /app/backend/generate_keys.sh

cd /app

if [[ $# -gt 0 ]]; then
    exec poetry run "$@"
else
    exec poetry run uvicorn backend.main:app --host "$APP_CONFIG__RUN__HOST" --port "$APP_CONFIG__RUN__PORT"
fi