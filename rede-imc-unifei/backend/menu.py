"""Menu de terminal do back-end: mineração dos currículos e geração do grafo.json.

Uso (dentro de backend/): python menu.py
"""
import subprocess
import sys
from pathlib import Path

PASTA = Path(__file__).resolve().parent
MINERACAO = PASTA / 'mineracao' / 'main.py'
GERADOR = PASTA / 'gerar_grafo.py'

MENU = """
=== Rede de colaboração ===
1) Rodar a mineração (currículos -> 4 CSVs)
2) Gerar o grafo.json (CSVs -> arquivo do site)
3) Fazer os dois em sequência
0) Sair
"""


def rodar(script: Path, *argumentos: str) -> bool:
    """Executa um script em um processo separado e indica se terminou sem erro."""
    resultado = subprocess.run([sys.executable, str(script), *argumentos], cwd=PASTA)
    if resultado.returncode != 0:
        print(f'\nErro em {script.name} (código {resultado.returncode}).')
    return resultado.returncode == 0


def confirmar() -> bool:
    """Pede confirmação antes de sobrescrever arquivos."""
    return input('Os arquivos anteriores serão substituídos. Continuar? [s/N] ').strip().lower() == 's'


def minerar() -> bool:
    """Roda a mineração com o caminho informado ou com o padrão de configuracao.py."""
    entrada = input('ZIP ou pasta dos currículos (Enter usa o padrão): ').strip().strip('"\'')
    if not entrada:
        return rodar(MINERACAO)
    caminho = Path(entrada).expanduser().resolve()
    if not caminho.exists():
        print(f'Caminho não encontrado: {caminho}')
        return False
    return rodar(MINERACAO, '--entrada', str(caminho))


def main() -> None:
    """Mostra o menu até a pessoa escolher sair."""
    while True:
        print(MENU)
        opcao = input('Opção: ').strip()
        if opcao == '0':
            return
        if opcao not in ('1', '2', '3'):
            print('Opção inválida.')
            continue
        if not confirmar():
            continue
        if opcao == '1':
            concluido = minerar()
        elif opcao == '2':
            concluido = rodar(GERADOR)
        else:
            concluido = minerar() and rodar(GERADOR)
        if concluido:
            print('\nConcluído.')


if __name__ == '__main__':
    try:
        main()
    except (KeyboardInterrupt, EOFError):
        print('\nEncerrado.')
