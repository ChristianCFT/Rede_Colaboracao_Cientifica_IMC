"""Caminhos, nomes de arquivos e colunas, paleta e regras de classificação por área."""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
# Cópia anônima (revisão às cegas). True: lê os CSVs anônimos da mineração (data/anonimo), em que o
# IMC aparece como INST-00 e os outros institutos como INST-01..11. False: lê os CSVs reais (data/raw).
DADOS_ANONIMOS = False
PASTA_DOS_CSVS = ROOT / 'data' / ('anonimo' if DADOS_ANONIMOS else 'raw')
# Sigla do instituto central da rede (a camada da mineração) como aparece nos CSVs lidos.
CAMADA = 'INST-00' if DADOS_ANONIMOS else 'IMC'
# No modo anônimo o link do Lattes não vai para o grafo.json (o dos CSVs anônimos é um link neutro, sem currículo).
MOSTRAR_LATTES = not DADOS_ANONIMOS
# No modo anônimo o título de uma atividade é o próprio código dela: a tela mostra este texto no lugar.
TITULO_OMITIDO = 'título omitido'
FILES = dict(saida='dataset_saida_IMC.csv', entrada='dataset_entrada_IMC.csv',
             unifei='dataset_completo_UNIFEI.csv', atividades='dataset_atividades_IMC.csv')

# Colunas lidas de dataset_atividades_IMC (o arquivo tem outras que a aplicação não usa).
COLUNAS_ATIVIDADES = ['id_atividade', 'ano', 'titulo']

DIMS = ['art', 'prj', 'ori', 'ban', 'ptt']  # ordem do vetor contagem
DIMN = ['Artigos', 'Projetos', 'Orientações', 'Bancas', 'Prod. téc.']

# Peso da colaboração (proposta metodológica, seção 5): importância de cada dimensão, somando 1.
# Ligado pelo nome da dimensão (não pela posição): pesos 4 / 2 / 2 / 1,5 / 0,5 de um total de 10.
ALFAS = {'art': 0.40, 'prj': 0.20, 'ori': 0.20, 'ptt': 0.15, 'ban': 0.05}

# Um professor com várias áreas entra em todos os grupos cujas palavras-chave aparecerem.
REGRAS_AREA = {'Computação': ['ciência da computação'],
               'Matemática': ['matemática', 'probabilidade e estatística']}

PALETA_REAL = {'IMC': '#d62728', 'EXT': '#9aa0a6', 'IFQ': '#1f77b4', 'IEM': '#ff7f0e', 'IEPG': '#2ca02c',
          'IESTI': '#9467bd', 'IRN': '#8c564b', 'ICPA': '#e377c2', 'IEDU': '#bcbd22', 'ICT': '#17becf',
          'ISEE': '#7f7f7f', 'IEI': '#393b79', 'UNIFEI - PA': '#ad494a'}
# As mesmas cores com os códigos dos CSVs anônimos (INST-01..11 seguem a ordem alfabética das siglas).
PALETA_ANONIMA = {'INST-00': '#d62728', 'EXT': '#9aa0a6', 'INST-01': '#e377c2', 'INST-02': '#17becf',
                  'INST-03': '#bcbd22', 'INST-04': '#393b79', 'INST-05': '#ff7f0e', 'INST-06': '#2ca02c',
                  'INST-07': '#9467bd', 'INST-08': '#1f77b4', 'INST-09': '#8c564b', 'INST-10': '#7f7f7f',
                  'INST-11': '#ad494a'}
PALETA = PALETA_ANONIMA if DADOS_ANONIMOS else PALETA_REAL
COR_GRUPO = {'Computação': '#2563eb', 'Matemática': '#f59e0b', 'Ambas': '#8b5cf6',
             'Outras': '#64748b', 'Sem área': '#94a3b8', 'cross': '#8b5cf6'}

# Arquivo lido pelo frontend, gerado por gerar_grafo.py (o Vite copia a pasta public/ para o build).
ARQUIVO_GRAFO = ROOT.parent / 'frontend' / 'public' / 'data' / 'grafo.json'
