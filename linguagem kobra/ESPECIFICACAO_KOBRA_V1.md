# Especificação Oficial da Linguagem Kobra

## Versão 1.0

| Identificação | Informação |
|---|---|
| **Status** | **APROVADA** |
| **Versão** | **1.0** |
| **Data** | **24/08/2026** |

> **Regra de precedência:** este documento define a sintaxe oficial da Linguagem Kobra. Em caso de divergência com o backend, frontend, exemplos, README, IDE ou extensão do VS Code, prevalecem as regras desta especificação.

---

## 1. Comentários

Os comentários utilizam o caractere `#`.

```kobra
# Isto é um comentário
```

## 2. Variáveis

As variáveis são declaradas diretamente, sem palavra reservada.

```kobra
nome = "Ana"
idade = 18
altura = 1.70
ativo = Verdadeiro
```

## 3. Valores especiais

```kobra
Verdadeiro
Falso
Nulo
```

## 4. Saída de dados

```kobra
imprimir("Olá, mundo!")
imprimir("Idade:", idade)
```

## 5. Entrada de dados

```kobra
nome = ler("Digite seu nome: ")
```

## 6. Condicionais

```kobra
se idade >= 18:
    imprimir("Maior de idade")
senaose idade >= 16:
    imprimir("Quase maior de idade")
senao:
    imprimir("Menor de idade")
```

## 7. Estruturas de repetição

### 7.1 Laço `para`

```kobra
para i em intervalo(5):
    imprimir(i)
```

### 7.2 Laço `enquanto`

```kobra
contador = 0

enquanto contador < 5:
    imprimir(contador)
    contador = contador + 1
```

## 8. Funções

A palavra `definir` é utilizada exclusivamente para criar funções.

```kobra
definir somar(a, b):
    retornar a + b

resultado = somar(10, 5)
imprimir("Resultado:", resultado)
```

## 9. Tipos básicos

```kobra
inteiro("10")
flutuante("10.5")
texto(100)
booleano(1)
lista()
dicionario()
conjunto()
tupla()
```

## 10. Operadores lógicos

- `e`
- `ou`
- `nao`
- `em`

## 11. Estrutura dos blocos

Os blocos utilizam dois-pontos (`:`) e indentação obrigatória de quatro espaços.

```kobra
se Verdadeiro:
    imprimir("Bloco válido")
```

Não serão utilizadas chaves `{}` para delimitar blocos.

## 12. Comandos não pertencentes à versão 1.0

Os seguintes comandos antigos não fazem parte da sintaxe oficial:

- `funcao`
- `entao`
- `faca`
- `ate`
- `fim_se`
- `fim_para`
- `fim_enquanto`
- `escreva`
- `leia`
- chaves `{}`

## 13. Restrições da plataforma web

Na execução pela plataforma educacional permanecerão bloqueados:

- `eval`;
- `exec`;
- acesso direto a arquivos;
- imports não autorizados;
- acesso à rede;
- execução de comandos do sistema;
- criação de processos.

## 14. Exemplo oficial completo

```kobra
# Primeiro programa oficial Kobra

definir calcular_media(nota1, nota2):
    retornar (nota1 + nota2) / 2

nome = "Maria"
media = calcular_media(8.5, 9.0)

imprimir("Aluno:", nome)
imprimir("Média:", media)

se media >= 7:
    imprimir("Aprovado")
senao:
    imprimir("Reprovado")

para i em intervalo(3):
    imprimir("Revisão número:", i + 1)
```

## 15. Sistema oficial de erros

### 15.1 Erros de compilação e análise

Ocorrem antes da execução, durante a análise léxica e sintática do código.

| Código | Categoria | Mensagem |
|---|---|---|
| `KOBRA-001` | Variável inexistente | Variável `'{nome}'` não encontrada |
| `KOBRA-002` | Sintaxe inválida | Estrutura inválida na linha `{linha}` |
| `KOBRA-003` | Dois-pontos ausente | Bloco necessita de `':'` |
| `KOBRA-004` | Indentação inválida | Use 4 espaços para blocos |
| `KOBRA-005` | Palavra proibida | Palavra `'{nome}'` não pertence à linguagem Kobra |
| `KOBRA-006` | Função inexistente | Função `'{nome}'` não encontrada |

### 15.2 Erros de execução

Ocorrem durante a execução do programa, no runtime.

| Código | Categoria | Mensagem |
|---|---|---|
| `KOBRA-101` | Divisão por zero | Não é permitido dividir por zero |
| `KOBRA-102` | Tipo incompatível | Operação inválida entre tipos |
| `KOBRA-103` | Conversão inválida | Não foi possível converter valor |
| `KOBRA-104` | Argumentos inválidos | Quantidade de argumentos incorreta |
| `KOBRA-105` | Tempo excedido | Execução interrompida por limite de tempo |

### 15.3 Formato padrão de resposta do runtime

O interpretador **nunca** deve retornar uma exceção Python diretamente ao cliente.

Toda resposta deve seguir um destes dois formatos JSON:

**Erro:**

```json
{
    "success": false,
    "code": "KOBRA-001",
    "message": "Variável 'nome' não encontrada",
    "line": 1,
    "column": 8
}
```

**Sucesso:**

```json
{
    "success": true,
    "output": "Olá mundo",
    "elapsed_ms": 25
}
```

### 15.4 Regras de implementação

- O campo `line` é obrigatório em erros de compilação; opcional em erros de execução quando a linha não puder ser determinada.
- O campo `column` é opcional — incluir quando disponível.
- O campo `elapsed_ms` registra o tempo total de execução em milissegundos.
- Erros internos do servidor não devem vazar mensagens de stack trace Python para o cliente.

---

## 16. Regra de compatibilidade

O backend, o frontend, a IDE, a documentação, os exemplos e a extensão do VS Code deverão seguir integralmente esta especificação.

## 17. Declaração para o README

O início do arquivo `README.md` deverá conter a seguinte declaração:

```markdown
> A sintaxe oficial da linguagem está definida no arquivo
> `ESPECIFICACAO_KOBRA_V1.md`. Em caso de divergência, a especificação oficial prevalece.
```

---

**Projeto Kobra — Especificação Oficial da Linguagem, versão 1.0.**
