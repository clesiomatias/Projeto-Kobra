"""Seed inicial do banco de dados Kobra.

Cria:
- Usuário administrador/professor
- 3 módulos da trilha inicial
- Lições com exemplos em Kobra 1.0
- Desafios básicos com test cases
- Badges de progressão

Uso:
    cd kobra-backend
    python seed.py

O script é idempotente — verifica existência antes de inserir.
"""

from __future__ import annotations

import asyncio
import os
import sys
from pathlib import Path

# Garante que kobra-backend/ esteja no path
sys.path.insert(0, str(Path(__file__).resolve().parent))

# Carrega .env antes de importar settings
from dotenv import load_dotenv  # type: ignore
load_dotenv(Path(__file__).resolve().parent / ".env")

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.core.config import settings
from app.core.security import hash_password
from app.db.base import Base
from app.db.models import (
    Badge, Challenge, Lesson, Module, User, UserRole,
)


# ── Dados do seed ─────────────────────────────────────────────────────────────

ADMIN = {
    "name": "Administrador Kobra",
    "email": settings.BOOTSTRAP_ADMIN_EMAIL or "admin@kobra.dev",
    "password": settings.BOOTSTRAP_ADMIN_PASSWORD or os.environ.get("KOBRA_ADMIN_PASSWORD", ""),
    "role": UserRole.admin,
}

if not ADMIN["password"]:
    raise RuntimeError("Defina BOOTSTRAP_ADMIN_PASSWORD no ambiente antes de executar o seed.")

BADGES = [
    {"name": "Primeiro Passo",    "description": "Completou o primeiro desafio",      "icon_slug": "star",     "xp_required": 50},
    {"name": "Aprendiz Kobra",    "description": "Acumulou 200 XP",                   "icon_slug": "snake",    "xp_required": 200},
    {"name": "Desenvolvedor",     "description": "Acumulou 500 XP",                   "icon_slug": "code",     "xp_required": 500},
    {"name": "Mestre Kobra",      "description": "Acumulou 1000 XP",                  "icon_slug": "trophy",   "xp_required": 1000},
    {"name": "Sequência de 7",    "description": "7 dias consecutivos de prática",    "icon_slug": "fire",     "xp_required": 0},
]

MODULES = [
    {
        "title": "Módulo 1 — Primeiros Passos",
        "description": "Aprenda a sintaxe básica da linguagem Kobra: variáveis, saída de dados e comentários.",
        "order": 1,
        "lessons": [
            {
                "title": "Olá, Kobra!",
                "order": 1,
                "theory_markdown": """# Olá, Kobra!

Bem-vindo à linguagem Kobra. Kobra é uma linguagem de programação em português,
criada para facilitar o aprendizado de lógica de programação.

## Saída de dados

Para exibir texto na tela, usamos `imprimir()`:

```kobra
imprimir("Olá, mundo!")
```

## Variáveis

Variáveis são criadas por atribuição direta:

```kobra
nome = "Ana"
idade = 18
altura = 1.70
ativo = Verdadeiro
```

## Comentários

Use `#` para comentários:

```kobra
# Isto é um comentário
imprimir("Kobra")  # comentário inline
```
""",
                "kobra_example": '# Meu primeiro programa Kobra\nnome = "Kobra"\nimprimir("Olá,", nome)',
                "challenges": [
                    {
                        "title": "Imprimir Olá Mundo",
                        "description": "Escreva um programa que imprima exatamente: `Olá Kobra`",
                        "initial_code": '# Escreva seu código aqui\nimprimir("")',
                        "test_cases": [{"input": "", "expected_output": "Olá Kobra"}],
                        "xp_reward": 50,
                    },
                    {
                        "title": "Variável e saída",
                        "description": "Crie uma variável `nome` com o valor `\"Maria\"` e imprima ela.",
                        "initial_code": "# Crie a variável nome\n",
                        "test_cases": [{"input": "", "expected_output": "Maria"}],
                        "xp_reward": 50,
                    },
                ],
            },
            {
                "title": "Tipos de Dados",
                "order": 2,
                "theory_markdown": """# Tipos de Dados

Kobra possui os seguintes tipos básicos:

| Tipo | Exemplo |
|---|---|
| Texto | `"Ana"` |
| Inteiro | `18` |
| Flutuante | `1.70` |
| Booleano | `Verdadeiro` / `Falso` |
| Nulo | `Nulo` |

## Conversão de tipos

```kobra
x = inteiro("10")
y = flutuante("3.14")
z = texto(100)
```
""",
                "kobra_example": 'idade = inteiro("20")\naltura = flutuante("1.75")\nimprimir("Idade:", idade)\nimprimir("Altura:", altura)',
                "challenges": [
                    {
                        "title": "Converter e imprimir",
                        "description": "Converta a string `\"42\"` para inteiro e imprima o resultado.",
                        "initial_code": '# Converta "42" para inteiro\n',
                        "test_cases": [{"input": "", "expected_output": "42"}],
                        "xp_reward": 75,
                    },
                ],
            },
        ],
    },
    {
        "title": "Módulo 2 — Decisões",
        "description": "Aprenda a controlar o fluxo do programa com condicionais.",
        "order": 2,
        "lessons": [
            {
                "title": "Condicionais",
                "order": 1,
                "theory_markdown": """# Condicionais

Use `se`, `senaose` e `senao` para tomar decisões:

```kobra
idade = 18

se idade >= 18:
    imprimir("Maior de idade")
senaose idade >= 16:
    imprimir("Quase maior")
senao:
    imprimir("Menor de idade")
```

## Operadores lógicos

- `e` — AND
- `ou` — OR
- `nao` — NOT

```kobra
se idade >= 18 e ativo:
    imprimir("Adulto ativo")
```
""",
                "kobra_example": 'nota = 8.5\nse nota >= 7:\n    imprimir("Aprovado")\nsenao:\n    imprimir("Reprovado")',
                "challenges": [
                    {
                        "title": "Maior ou menor",
                        "description": "Dado `idade = 20`, imprima `\"Maior\"` se for >= 18, senão `\"Menor\"`.",
                        "initial_code": "idade = 20\n# Escreva o condicional\n",
                        "test_cases": [{"input": "", "expected_output": "Maior"}],
                        "xp_reward": 75,
                    },
                    {
                        "title": "Aprovado ou reprovado",
                        "description": "Dado `nota = 6`, imprima `\"Aprovado\"` se >= 7, senão `\"Reprovado\"`.",
                        "initial_code": "nota = 6\n",
                        "test_cases": [{"input": "", "expected_output": "Reprovado"}],
                        "xp_reward": 75,
                    },
                ],
            },
        ],
    },
    {
        "title": "Módulo 3 — Repetição",
        "description": "Aprenda a repetir ações com laços para e enquanto.",
        "order": 3,
        "lessons": [
            {
                "title": "Laço para",
                "order": 1,
                "theory_markdown": """# Laço para

Use `para` com `intervalo()` para repetir ações:

```kobra
para i em intervalo(5):
    imprimir(i)
```

Saída: `0 1 2 3 4`

## Acumulador

```kobra
soma = 0
para i em intervalo(5):
    soma = soma + i
imprimir(soma)  # 10
```
""",
                "kobra_example": "para i em intervalo(3):\n    imprimir(\"Repetição:\", i + 1)",
                "challenges": [
                    {
                        "title": "Contar até 3",
                        "description": "Imprima os números 1, 2 e 3, cada um em uma linha.",
                        "initial_code": "# Use para e intervalo\n",
                        "test_cases": [{"input": "", "expected_output": "1\n2\n3"}],
                        "xp_reward": 100,
                    },
                    {
                        "title": "Soma de 0 a 4",
                        "description": "Calcule a soma de `intervalo(5)` e imprima o resultado.",
                        "initial_code": "soma = 0\n# Complete o laço\n",
                        "test_cases": [{"input": "", "expected_output": "10"}],
                        "xp_reward": 100,
                    },
                ],
            },
            {
                "title": "Laço enquanto",
                "order": 2,
                "theory_markdown": """# Laço enquanto

Use `enquanto` para repetir enquanto uma condição for verdadeira:

```kobra
contador = 0
enquanto contador < 5:
    imprimir(contador)
    contador = contador + 1
```
""",
                "kobra_example": "n = 1\nenquanto n <= 3:\n    imprimir(n)\n    n = n + 1",
                "challenges": [
                    {
                        "title": "Contagem regressiva",
                        "description": "Use `enquanto` para imprimir 3, 2, 1 em linhas separadas.",
                        "initial_code": "n = 3\n# Complete o laço\n",
                        "test_cases": [{"input": "", "expected_output": "3\n2\n1"}],
                        "xp_reward": 100,
                    },
                ],
            },
        ],
    },
]


# ── Engine e sessão ───────────────────────────────────────────────────────────

def _make_engine():
    url = settings.DATABASE_URL
    return create_async_engine(url, pool_size=2, max_overflow=0, echo=False)


# ── Funções de seed ───────────────────────────────────────────────────────────

async def seed_badges(db: AsyncSession) -> None:
    for data in BADGES:
        exists = await db.scalar(select(Badge).where(Badge.name == data["name"]))
        if not exists:
            db.add(Badge(**data))
    await db.flush()
    print(f"  ✓ {len(BADGES)} badges verificados")


async def seed_admin(db: AsyncSession) -> None:
    exists = await db.scalar(select(User).where(User.email == ADMIN["email"]))
    if not exists:
        db.add(User(
            name=ADMIN["name"],
            email=ADMIN["email"],
            hashed_password=hash_password(ADMIN["password"]),
            role=ADMIN["role"],
        ))
        await db.flush()
        print(f"  ✓ Admin criado: {ADMIN['email']}")
    else:
        if exists.role != UserRole.admin:
            exists.role = UserRole.admin
            await db.flush()
        print(f"  · Admin já existe: {ADMIN['email']}")


async def seed_modules(db: AsyncSession) -> None:
    total_challenges = 0
    for mod_data in MODULES:
        lessons_data = mod_data.pop("lessons")
        exists = await db.scalar(select(Module).where(Module.title == mod_data["title"]))
        if exists:
            print(f"  · Módulo já existe: {mod_data['title']}")
            mod_data["lessons"] = lessons_data
            continue

        module = Module(**mod_data)
        db.add(module)
        await db.flush()

        for lesson_data in lessons_data:
            challenges_data = lesson_data.pop("challenges")
            lesson = Lesson(module_id=module.id, **lesson_data)
            db.add(lesson)
            await db.flush()

            for ch_data in challenges_data:
                db.add(Challenge(lesson_id=lesson.id, **ch_data))
                total_challenges += 1

            lesson_data["challenges"] = challenges_data

        mod_data["lessons"] = lessons_data
        print(f"  ✓ Módulo criado: {mod_data['title']}")

    await db.flush()
    if total_challenges:
        print(f"  ✓ {total_challenges} desafios criados")


# ── Entry point ───────────────────────────────────────────────────────────────

async def main() -> None:
    print("\n🐍 Kobra Seed — iniciando...\n")

    engine = _make_engine()

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        print("  ✓ Tabelas verificadas\n")

    AsyncSession_ = async_sessionmaker(engine, expire_on_commit=False)

    async with AsyncSession_() as db:
        async with db.begin():
            await seed_badges(db)
            await seed_admin(db)
            await seed_modules(db)

    await engine.dispose()
    print("\n✅ Seed concluído.\n")
    print(f"  Admin:  {ADMIN['email']}")
    print()


if __name__ == "__main__":
    asyncio.run(main())
