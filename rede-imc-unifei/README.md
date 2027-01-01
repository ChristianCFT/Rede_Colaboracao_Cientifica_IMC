# Rede de Colaboração Científica · IMC/UNIFEI

Visualização interativa de **quem colabora com quem** no Instituto de Matemática e Computação (IMC) da UNIFEI, montada a partir dos currículos Lattes.

```
Currículos Lattes (ZIP) → Mineração (4 CSVs) → grafo.json → Site
```

O site é estático: ele só lê o `grafo.json` e não precisa de Python rodando.

## Requisitos

- Python 3.14
- Node.js 18 ou superior

## Como executar

### 1. Preparar o Python (só na primeira vez)

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate        # Windows (PowerShell): .venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

### 2. Atualizar os dados (só quando mudarem)

Dentro de `backend/`, com o `.venv` ativo:

```bash
python menu.py
```

| Opção | O que faz | Quando usar |
|---|---|---|
| 1 | Minera os currículos e grava os 4 CSVs | Os currículos mudaram |
| 2 | Gera o `grafo.json` | Os CSVs ou o `config.py` mudaram |
| 3 | Faz as duas etapas | Atualização completa |
| 0 | Sai | |

Na mineração, pressione Enter para usar o caminho padrão ou informe o ZIP ou a pasta dos currículos.

> Depois de minerar, gere o `grafo.json` de novo. Sem isso, o site mostra os dados antigos.

### 3. Abrir o site

```bash
cd ../frontend
npm install        # só na primeira vez
npm run dev
```

Abra <http://localhost:5173>.

## Usando o site

- **Filtros:** busca por nome, dimensões, período, tipo de relação e área.
- **Clique em um pesquisador** para ver os parceiros, ou **em uma ligação** para ver as atividades da dupla.
- **Peso da colaboração (tecla P):** destaca as relações mais fortes.
- **Exportar em PDF:** salva o grafo como está na tela.
- **Atalhos:** `Esc` limpa a seleção, `+` e `−` dão zoom, `F` enquadra a rede.

## Como a rede é montada

Cada ponto é um pesquisador e cada ligação é uma colaboração com alguém do IMC, em cinco dimensões:

| Sigla | Dimensão | Importância no peso |
|---|---|---|
| ART | Artigos científicos | 0,40 |
| PRJ | Projetos de pesquisa | 0,20 |
| ORI | Orientações em conjunto | 0,20 |
| PTT | Produção técnico-tecnológica | 0,15 |
| BAN | Bancas | 0,05 |

O peso vai de 0 a 1. Os valores podem ser ajustados em `backend/src/config.py` (`ALFAS`).

## Dados anônimos

Por padrão, o projeto usa **dados reais**. Para anonimizar:

1. Em `backend/mineracao/configuracao.py`, use `ANONIMIZAR = True` e rode a mineração.
2. Em `backend/src/config.py`, use `DADOS_ANONIMOS = True`.
3. Gere o `grafo.json` de novo.


## Estrutura

```
backend/
├── menu.py          menu para atualizar os dados
├── gerar_grafo.py   gera o grafo.json
├── mineracao/       lê os currículos (tem README próprio)
├── data/            CSVs da rede
└── src/             pesos e posições
frontend/
├── public/data/     grafo.json
└── src/             código do site
```

## Publicar

A Vercel usa o `vercel.json` para publicar apenas o `frontend/`. Antes do push, confira se o `grafo.json` atualizado está no commit.

Para testar o build no seu computador:

```bash
cd frontend
npm run build
npm run preview
```