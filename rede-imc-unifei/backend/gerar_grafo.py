"""Gera o grafo.json que o frontend lê: lê os 4 CSVs da mineração, calcula posições e pesos e grava o arquivo.

Uso (dentro de backend/): python gerar_grafo.py [--saida ARQUIVO]
Sem argumentos, grava em ARQUIVO_GRAFO (frontend/public/data/grafo.json). Rode de novo sempre que a
mineração gerar CSVs novos ou mudar algo em src/config.py (α, regras de área, paleta).
"""
import argparse
import json
import time
from pathlib import Path

from src.config import ARQUIVO_GRAFO, DADOS_ANONIMOS, PASTA_DOS_CSVS
from src.engine.engine import montar_grafo


def gravar(grafo: dict, destino: Path) -> None:
    """Grava o JSON compacto, criando a pasta se ela ainda não existir."""
    destino.parent.mkdir(parents=True, exist_ok=True)
    destino.write_text(json.dumps(grafo, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')


def imprimir_resumo(grafo: dict, destino: Path, segundos: float) -> None:
    """Mostra o que foi gravado e de quais dados veio."""
    dados = 'ANÔNIMOS' if DADOS_ANONIMOS else 'REAIS (não publique este arquivo na revisão às cegas)'
    print(f'[+] Dados {dados}, lidos de {PASTA_DOS_CSVS}')
    print(f'[+] {len(grafo["nodes"])} pesquisadores na rede principal, {len(grafo["edges"])} relações, '
          f'{len(grafo["sem_colaboracao"])} sem colaboração')
    print(f'[+] Gravado em {destino} ({destino.stat().st_size / 1e6:.2f} MB) em {segundos:.0f} s')


def main() -> None:
    leitor = argparse.ArgumentParser(description='Gera o grafo.json lido pelo frontend.')
    leitor.add_argument('--saida', type=Path, default=ARQUIVO_GRAFO, help='arquivo JSON a gravar')
    destino = leitor.parse_args().saida

    print('[1/2] Lendo os CSVs e calculando posições e pesos (cerca de 1 minuto)...')
    inicio = time.perf_counter()
    grafo = montar_grafo()
    print('[2/2] Gravando o arquivo...')
    gravar(grafo, destino)
    imprimir_resumo(grafo, destino, time.perf_counter() - inicio)


if __name__ == '__main__':
    main()
