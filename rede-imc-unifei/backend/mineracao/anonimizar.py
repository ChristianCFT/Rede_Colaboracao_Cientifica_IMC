"""Grava a cópia anônima de 4 CSVs que já existem, sem rodar a mineração de novo.

Uso: python mineracao/anonimizar.py [--entrada PASTA] [--saida PASTA]
Sem argumentos, lê backend/data/raw e grava em backend/data/anonimo (caminhos do configuracao.py).
Termina com erro (código 1) se a conferência achar algum problema.
"""
import argparse
import sys
from pathlib import Path

from configuracao import PASTA_ANONIMA, PASTA_DO_MAPA, SAIDA_PADRAO
from src import anonimizacao


def main():
    """Lê os 4 CSVs da entrada, grava a cópia anônima e mostra o resultado das conferências."""
    leitor = argparse.ArgumentParser(description='Grava a cópia anônima dos 4 CSVs da rede.')
    leitor.add_argument('--entrada', default=SAIDA_PADRAO, help='pasta com os 4 CSVs originais')
    leitor.add_argument('--saida', default=PASTA_ANONIMA, help='pasta dos 4 CSVs anônimos')
    argumentos = leitor.parse_args()

    print('Gravando a cópia anônima dos 4 CSVs...')
    saida = Path(argumentos.saida)
    problemas = anonimizacao.anonimizar_pasta(Path(argumentos.entrada), saida, PASTA_DO_MAPA)
    anonimizacao.imprimir_resultado(problemas, saida, PASTA_DO_MAPA)
    if problemas:
        sys.exit(1)


if __name__ == '__main__':
    main()
