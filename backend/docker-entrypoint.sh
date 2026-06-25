#!/bin/sh
set -e

echo "[entrypoint] 套用資料庫 schema (prisma db push)..."
npx prisma db push --skip-generate

if [ "${SEED:-1}" = "1" ]; then
  echo "[entrypoint] 寫入種子資料 (idempotent)..."
  npx ts-node prisma/seed.ts || echo "[entrypoint] seed 略過/失敗,繼續啟動"
fi

echo "[entrypoint] 啟動 API..."
exec node dist/src/main.js
