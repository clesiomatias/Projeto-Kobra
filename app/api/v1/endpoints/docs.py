from app.kobra.language import KOBRA_KEYWORD_MAP
from app.schemas.schemas import DictionaryEntry, DictionaryOut
from fastapi import APIRouter

router = APIRouter(prefix="/docs", tags=["Docs"])

# Metadados extras por categoria
_CATEGORIES: dict[str, tuple[str, str]] = {
    "imprimir":   ("saida",      "Exibe texto ou valor de variável no console."),
    "escreva":    ("saida",      "Alias de imprimir. Exibe texto no console."),
    "ler":        ("entrada",    "Lê entrada digitada pelo usuário."),
    "leia":       ("entrada",    "Alias de ler. Lê entrada do usuário."),
    "se":         ("controle",   "Estrutura condicional — executa bloco se condição for verdadeira."),
    "senao":      ("controle",   "Bloco alternativo do 'se'."),
    "senaose":    ("controle",   "Condição alternativa encadeada."),
    "para":       ("repeticao",  "Laço de repetição com contador."),
    "enquanto":   ("repeticao",  "Laço que repete enquanto condição for verdadeira."),
    "funcao":     ("funcao",     "Define uma função reutilizável."),
    "retornar":   ("funcao",     "Retorna um valor de dentro de uma função."),
    "verdadeiro": ("valor",      "Valor booleano verdadeiro."),
    "falso":      ("valor",      "Valor booleano falso."),
    "nulo":       ("valor",      "Representa ausência de valor."),
    "faixa":      ("utilitario", "Gera uma sequência numérica."),
    "tamanho":    ("utilitario", "Retorna o tamanho de uma lista ou texto."),
    "quebrar":    ("controle",   "Interrompe o laço atual."),
    "continuar":  ("controle",   "Pula para a próxima iteração do laço."),
    "classe":     ("oo",         "Define uma classe (orientação a objetos)."),
    "tentar":     ("erro",       "Bloco de tratamento de exceções."),
    "exceto":     ("erro",       "Captura uma exceção específica."),
}


@router.get("/dictionary", response_model=DictionaryOut)
async def get_dictionary():
    entries = []
    for kobra_kw, python_kw in KOBRA_KEYWORD_MAP.items():
        if not python_kw:
            continue
        meta = _CATEGORIES.get(kobra_kw, ("geral", f"Equivalente a '{python_kw}' em Python."))
        entries.append(DictionaryEntry(
            kobra=kobra_kw,
            python=python_kw,
            category=meta[0],
            description=meta[1],
        ))
    return DictionaryOut(entries=entries, total=len(entries))
