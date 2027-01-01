# Mineração dos currículos Lattes

Lê os currículos Lattes (HTML) dos docentes da UNIFEI e gera os **4 CSVs** usados para montar o `grafo.json`.

> Visão geral do projeto: [README principal](../../README.md).

## Como rodar

Dentro de `backend/`, com o `.venv` ativo:

```bash
python menu.py
```

Escolha **1** para só minerar ou **3** para minerar e gerar o `grafo.json`. Os CSVs são gravados em `backend/data/raw/`.

<details>
<summary>Rodar sem o menu</summary>

```bash
python mineracao/main.py --entrada outro.zip --saida /tmp/teste
```

Sem opções, usa o ZIP e a pasta padrão.

</details>

## Entrada

O ZIP padrão é `mineracao/dados/brutos/Professores_v8.zip`, com uma pasta por instituto:

```
IMC - Instituto de Matemática e Computação/
├── IMC.txt              nome - link Lattes - link SIGAA
└── Nome do Professor/
    └── Currículo ... (Nome do Professor).html
```

A primeira palavra da pasta (`IMC`, `IFQ`...) precisa estar em `SIGLA_POR_PASTA`, no `configuracao.py`.

## Saída

| Arquivo | Conteúdo |
|---|---|
| `dataset_completo_UNIFEI.csv` | Docentes da UNIFEI |
| `dataset_entrada_IMC.csv` | Pesquisadores da rede (vértices) |
| `dataset_saida_IMC.csv` | Relações entre pesquisadores (arestas) |
| `dataset_atividades_IMC.csv` | Atividades, sem repetição |

Os vetores seguem a ordem `[ART, PRJ, ORI, BAN, PTT]`.

## Como funciona

1. Lê os índices e os currículos.
2. Extrai as atividades das cinco dimensões.
3. Identifica quem é cada nome citado, priorizando o link do Lattes. Nomes não reconhecidos ficam fora da rede.
4. Junta a mesma atividade registrada em vários currículos.
5. Monta as duplas e conta as colaborações.
6. Grava os CSVs.

**O que conta como colaboração:** em artigos, projetos e produção técnica, todos os participantes identificados. Em orientações, orientador e coorientador. Em bancas, os avaliadores (o candidato não conta).

## Dados anônimos

Com `ANONIMIZAR = True` no `configuracao.py`, a mineração grava também uma cópia anônima em `backend/data/anonimo/`. Os CSVs originais não mudam.

Para anonimizar CSVs que já existem, sem minerar de novo:

```bash
python mineracao/anonimizar.py
```

## Onde mudar as regras

- `configuracao.py`: caminhos, siglas, papéis e limiares.
- `correspondencias_confirmadas.json`: identidades revisadas à mão.
- `src/`: o código de cada etapa.