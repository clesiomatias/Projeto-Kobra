#!/bin/bash
# =============================================================================
# Kobra Backend 1.0 — Validação Final
# Executa: PostgreSQL → Migration → Seed → Testes
# =============================================================================

set -e

BACKEND_DIR="$(cd "$(dirname "$0")" && pwd)"
PYTEST="/home/clesio/.local/bin/pytest"
PIP="/home/clesio/.local/bin/pip"

cd "$BACKEND_DIR"

echo ""
echo "🐍 Kobra Backend 1.0 — Validação Final"
echo "======================================="
echo ""

# ── 1. PostgreSQL via Docker ──────────────────────────────────────────────────
echo "▶ 1. Subindo PostgreSQL..."

docker run -d \
  --name kobra_postgres \
  --rm \
  -e POSTGRES_USER=kobra \
  -e POSTGRES_PASSWORD=kobra2026 \
  -e POSTGRES_DB=kobra \
  -p 5432:5432 \
  postgres:16-alpine 2>/dev/null || echo "  · container já existe, continuando..."

echo "  · aguardando PostgreSQL ficar pronto..."
for i in $(seq 1 20); do
  docker exec kobra_postgres pg_isready -U kobra -d kobra -q 2>/dev/null && break
  sleep 1
done
echo "  ✓ PostgreSQL pronto"
echo ""

# ── 2. Validar conexão ────────────────────────────────────────────────────────
echo "▶ 2. Validando conexão..."
python3.13 -c "
import sys
sys.path.insert(0, '.')
import os
os.environ.setdefault('ENV_FILE', '.env')
from app.core.config import settings
print('  DATABASE_URL:', settings.DATABASE_URL)
print('  ✓ Settings carregado')
"
echo ""

# ── 3. Instalar dependências ──────────────────────────────────────────────────
echo "▶ 3. Instalando dependências..."
$PIP install \
  "pydantic[email]" \
  python-multipart \
  pytest-asyncio \
  python-dotenv \
  asyncpg \
  --quiet 2>&1 | grep -v "^$" | grep -v "notice" || true
echo "  ✓ Dependências instaladas"
echo ""

# ── 4. Migration ──────────────────────────────────────────────────────────────
echo "▶ 4. Gerando migration..."
export DATABASE_URL="postgresql+asyncpg://kobra:kobra2026@localhost:5432/kobra"

python3.13 -m alembic revision --autogenerate -m "kobra_runtime_integration" 2>&1 | tail -3
echo ""

echo "▶ 5. Aplicando migration..."
python3.13 -m alembic upgrade head 2>&1 | tail -5
echo ""

echo "▶ 6. Verificando migration atual..."
python3.13 -m alembic current 2>&1
echo ""

# ── 5. Seed ───────────────────────────────────────────────────────────────────
echo "▶ 7. Executando seed..."
python3.13 seed.py
echo ""

# ── 6. Testes Runtime (50 testes) ────────────────────────────────────────────
echo "▶ 8. Testes do Runtime Kobra..."
cd "linguagem kobra/tests/runtime"
$PYTEST . -v --tb=short 2>&1
cd "$BACKEND_DIR"
echo ""

# ── 7. Testes de Integração API (13 testes) ───────────────────────────────────
echo "▶ 9. Testes de Integração API..."
$PYTEST tests/ -v --tb=short 2>&1
echo ""

echo "======================================="
echo "✅ Validação concluída."
echo ""
echo "  Próximo passo:"
echo "  python3.13 -m uvicorn app.main:app --reload"
echo "  Swagger: http://localhost:8000/docs"
echo ""
