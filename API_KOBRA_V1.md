# API Kobra v1.0 — Documentação Oficial

| Campo | Valor |
|---|---|
| **Versão** | 1.0 |
| **Base URL** | `https://api.kobra.dev/api/v1` |
| **Formato** | JSON |
| **Autenticação** | Bearer JWT |

> Documentação interativa disponível em `/docs` (Swagger) e `/redoc` quando o servidor estiver rodando.

---

## Autenticação

A API usa JWT (JSON Web Token). O token deve ser enviado no header de todas as rotas protegidas:

```
Authorization: Bearer <token>
```

### POST /auth/register

Cria uma nova conta de aluno.

**Body:**
```json
{
  "name": "Ana Silva",
  "email": "ana@email.com",
  "password": "minhasenha123"
}
```

**Resposta 201:**
```json
{
  "id": "uuid",
  "name": "Ana Silva",
  "email": "ana@email.com",
  "role": "aluno",
  "xp": 0,
  "streak_days": 0,
  "created_at": "2026-08-24T10:00:00Z",
  "badges": []
}
```

**Erros:**
- `400` — e-mail já cadastrado

---

### POST /auth/login

Autentica e retorna o token JWT.

**Body** (`application/x-www-form-urlencoded`):
```
username=ana@email.com&password=minhasenha123
```

**Resposta 200:**
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "token_type": "bearer"
}
```

**Erros:**
- `401` — credenciais inválidas

---

### GET /auth/me

Retorna os dados do usuário autenticado.

**Headers:** `Authorization: Bearer <token>`

**Resposta 200:**
```json
{
  "id": "uuid",
  "name": "Ana Silva",
  "email": "ana@email.com",
  "role": "aluno",
  "xp": 150,
  "streak_days": 3,
  "created_at": "2026-08-24T10:00:00Z",
  "badges": [
    {
      "id": 1,
      "name": "Primeiro Passo",
      "description": "Completou o primeiro desafio",
      "icon_slug": "star",
      "xp_required": 50,
      "unlocked_at": "2026-08-24T11:00:00Z"
    }
  ]
}
```

---

## Runner

Execução de código Kobra.

### POST /runner/run

Executa código e retorna o resultado.

**Headers:** `Authorization: Bearer <token>`

**Body:**
```json
{
  "code": "imprimir(\"Olá Kobra\")",
  "language": "kobra"
}
```

| Campo | Tipo | Valores | Padrão |
|---|---|---|---|
| `code` | string | 1–8192 chars | — |
| `language` | string | `"kobra"` | `"kobra"` |

**Resposta 200 — Sucesso:**
```json
{
  "success": true,
  "output": "Olá Kobra\n",
  "elapsed_ms": 42
}
```

**Resposta 200 — Erro Kobra:**
```json
{
  "success": false,
  "code": "KOBRA-001",
  "message": "Variável 'nome' não encontrada",
  "line": 1,
  "column": 10
}
```

**Códigos de erro:**

| Código | Categoria | Quando ocorre |
|---|---|---|
| `KOBRA-001` | Variável inexistente | Variável usada sem declaração |
| `KOBRA-002` | Sintaxe inválida | Estrutura inválida no código |
| `KOBRA-003` | Dois-pontos ausente | Bloco sem `:` |
| `KOBRA-004` | Indentação inválida | Não usa 4 espaços |
| `KOBRA-005` | Palavra proibida | Uso de `funcao`, `escreva`, `importar`, etc. |
| `KOBRA-006` | Função inexistente | Chamada de função não definida |
| `KOBRA-101` | Divisão por zero | `x / 0` |
| `KOBRA-102` | Tipo incompatível | `"texto" + 1` |
| `KOBRA-103` | Conversão inválida | `inteiro("abc")` |
| `KOBRA-104` | Argumentos inválidos | Número errado de argumentos |
| `KOBRA-105` | Tempo excedido | Loop infinito ou código lento |

**Erros HTTP:**
- `401` — token ausente ou inválido
- `422` — linguagem inválida ou código vazio

---

### POST /runner/playground

Executa código Kobra para visitantes sem conta. O endpoint deve ser chamado pelo proxy
Next.js, que assina a sessão com `PLAYGROUND_PROXY_SECRET`; não envie essa chave ao navegador.
O limite é de 10 execuções por minuto por sessão. O executor mantém os limites de tempo,
memória e saída já aplicados no modo autenticado.

**Body:**
```json
{
  "code": "imprimir(\"Olá\")"
}
```

Python não é aceito nesse endpoint. O limite é persistido no PostgreSQL e a assinatura é
obrigatória. Configure o mesmo segredo no Render e no Netlify; sem ele, o endpoint retorna 503.

---

### POST /runner/transpile

Transpila código Kobra para Python sem executar.

**Headers:** `Authorization: Bearer <token>`

**Body:**
```json
{
  "code": "imprimir(\"Olá\")"
}
```

**Resposta 200:**
```json
{
  "python_code": "print('Olá')"
}
```

---

### POST /runner/submit-challenge/{challenge_id}

Submete código para avaliação de um desafio.

**Headers:** `Authorization: Bearer <token>`

**Path:** `challenge_id` — ID do desafio

**Body:**
```json
{
  "code": "imprimir(\"Olá Kobra\")",
  "language": "kobra"
}
```

**Resposta 200:**
```json
{
  "all_passed": true,
  "xp_earned": 50,
  "message": "Parabéns! Desafio concluído!",
  "test_results": [
    {
      "passed": true,
      "expected": "Olá Kobra",
      "got": "Olá Kobra"
    }
  ]
}
```

**Erros:**
- `404` — desafio não encontrado

---

## Módulos

### GET /modules/

Lista todos os módulos com lições e status de progresso do usuário.

**Headers:** `Authorization: Bearer <token>`

**Resposta 200:**
```json
[
  {
    "id": 1,
    "title": "Módulo 1 — Primeiros Passos",
    "description": "Aprenda a sintaxe básica da linguagem Kobra.",
    "order": 1,
    "is_active": true,
    "lessons": [
      {
        "id": 1,
        "title": "Olá, Kobra!",
        "theory_markdown": "# Olá, Kobra!\n...",
        "kobra_example": "imprimir(\"Olá\")",
        "order": 1,
        "challenges": [
          {
            "id": 1,
            "title": "Imprimir Olá Mundo",
            "description": "Escreva um programa que imprima: Olá Kobra",
            "initial_code": "imprimir(\"\")",
            "xp_reward": 50,
            "status": "pendente"
          }
        ]
      }
    ]
  }
]
```

---

## Progresso

### GET /progress/

Retorna o progresso do usuário em todos os desafios.

**Headers:** `Authorization: Bearer <token>`

**Resposta 200:**
```json
[
  {
    "challenge_id": 1,
    "status": "concluido",
    "attempts": 2,
    "completed_at": "2026-08-24T12:00:00Z",
    "xp_earned": 50
  }
]
```

---

## Painel do Professor

> Requer `role: professor`.

### GET /teacher/metrics

Retorna métricas dos alunos matriculados em turmas no escopo do usuário. Professores veem
somente as turmas que lhes foram atribuídas; administradores podem consultar toda a plataforma.
Filtros opcionais: `school_id`, `class_id` e `academic_year`.

**Headers:** `Authorization: Bearer <token>` (professor)

**Resposta 200:**
```json
{
  "total_students": 25,
  "avg_completion_pct": 42.5,
  "avg_xp": 180.0,
  "students": [
    {
      "user_id": "uuid",
      "name": "Ana Silva",
      "email": "ana@email.com",
      "xp": 250,
      "streak_days": 5,
      "completed_challenges": 4,
      "total_attempts": 7,
      "last_login": "2026-08-24T10:00:00Z",
      "progress_pct": 57.1
    }
  ]
}
```

**Erros:**
- `403` — usuário não é professor

### GET /teacher/classes

Lista as turmas ativas que o professor pode consultar. Administradores recebem todas as turmas
ativas. Use essa resposta para oferecer filtros por escola, turma e ano letivo.

---

## Escolas e turmas (admin)

Todos os endpoints abaixo exigem perfil administrador.

- `GET /admin/schools` e `POST /admin/schools` — listar e cadastrar escolas.
- `PATCH /admin/schools/{school_id}` — renomear ou desativar/reativar escola.
- `GET /admin/classes` e `POST /admin/classes` — listar e cadastrar turmas por escola/ano.
- `PATCH /admin/classes/{classroom_id}` — renomear ou desativar/reativar turma.
- `GET /admin/classes/{classroom_id}/members` — listar alunos e professores vinculados.
- `PUT|DELETE /admin/classes/{classroom_id}/students/{user_id}` — matricular/remover aluno.
- `PUT|DELETE /admin/classes/{classroom_id}/teachers/{user_id}` — atribuir/remover professor.

Cada aluno pode ter uma matrícula ativa por ano letivo. Para transferir, remova a matrícula
atual antes de matriculá-lo em outra turma; o registro anterior permanece no histórico.
Professores podem ser atribuídos a várias turmas.

---

## Dicionário

### GET /docs/dictionary

Retorna o dicionário Kobra → Python.

**Resposta 200:**
```json
{
  "total": 35,
  "entries": [
    {
      "kobra": "imprimir",
      "python": "print",
      "category": "saída",
      "description": "Exibe valores na tela"
    },
    {
      "kobra": "definir",
      "python": "def",
      "category": "função",
      "description": "Define uma função"
    }
  ]
}
```

---

## Health Check

### GET /health

Verifica se a API está no ar. Não requer autenticação.

**Resposta 200:**
```json
{
  "status": "ok",
  "version": "1.0.0"
}
```

---

## Fluxo completo de uso

```
1. POST /auth/register     → cria conta
2. POST /auth/login        → obtém token JWT
3. GET  /modules/          → lista módulos e desafios
4. POST /runner/run        → testa código livremente
5. POST /runner/submit-challenge/{id}  → submete para avaliação
6. GET  /progress/         → consulta progresso e XP
7. GET  /auth/me           → verifica badges desbloqueados
```

---

## Notas de implementação

- Todos os erros de execução Kobra retornam **HTTP 200** com `success: false` — o erro é semântico, não de protocolo.
- O campo `elapsed_ms` está presente apenas em respostas de sucesso.
- Os campos `line` e `column` em respostas de erro são opcionais — presentes quando o interpretador consegue determinar a localização.
- O tempo máximo de execução é **5 segundos**. Código que exceder retorna `KOBRA-105`.
- O tamanho máximo de código aceito é **8192 caracteres**.
- A saída máxima por execução é **10.000 caracteres**.
