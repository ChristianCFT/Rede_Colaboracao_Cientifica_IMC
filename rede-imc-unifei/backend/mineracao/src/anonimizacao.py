"""Etapa extra (chave ANONIMIZAR): grava uma cópia anônima dos 4 CSVs para a revisão às cegas.

Lê os 4 CSVs já gravados e troca por códigos tudo o que identifica alguém: ids (SIAPE, Lattes e
hash do nome), nomes, siglas de instituto (menos as de INSTITUTOS_MANTIDOS), links do Lattes,
títulos, DOIs, registros e nomes soltos. Grava os 4 CSVs anônimos em outra pasta, com as mesmas
colunas, a mesma ordem de linhas e o mesmo formato. Os CSVs originais não são alterados.

Os códigos dos pesquisadores seguem a ordem alfabética dos ids originais, então quem ordena ou
desempata por id (Louvain, rankings) chega ao mesmo resultado. O mapa real -> código vai para fora
do repositório. No fim há duas conferências: só as colunas trocadas podem ter mudado, e nada do que
era real pode ter sobrado nos CSVs anônimos.
"""
import collections
import csv
import json

from configuracao import (CAMADA, CODIGO_DA_CAMADA, INSTITUTOS_MANTIDOS, NOME_DOCENTE, NOME_EXTERNO,
                          PALAVRAS_PROIBIDAS, PREFIXO_DO_TEXTO, PREFIXO_INSTITUTO,
                          PREFIXO_PESQUISADOR, SIGLA_EXTERNO, SIGLA_POR_PASTA, URL_NEUTRA)
from src.csvs import gravar_csv
from src.textos import normalizar

ARQUIVOS = {'completo': 'dataset_completo_UNIFEI.csv',
            'entrada': f'dataset_entrada_{CAMADA}.csv',
            'saida': f'dataset_saida_{CAMADA}.csv',
            'atividades': f'dataset_atividades_{CAMADA}.csv'}
COLUNA_IDS_DA_CAMADA = f'ids_participantes_{CAMADA}'
# Colunas que a anonimização troca. Todas as outras têm de sair idênticas às originais.
COLUNAS_TROCADAS = {
    'completo': {'pesquisador_id', 'nome', 'instituto', 'ciape', 'lattes_url'},
    'entrada': {'nome do pesquisador', 'instituto', 'pesquisador_id', 'observacao'},
    'saida': {'nome do pesquisador 1', 'nome do pesquisador 2', 'instituto pesquisador 1',
              'instituto pesquisador 2', 'id pesquisador 1', 'id pesquisador 2',
              'tipo de relacao'},
    'atividades': {'titulo', 'doi', 'numero_registro', 'aluno_ou_candidato', 'ids_participantes',
                   'nomes_participantes', 'institutos_participantes', COLUNA_IDS_DA_CAMADA,
                   'nomes_nao_resolvidos', 'registrado_no_cv_de', 'fontes',
                   'chave_deduplicacao'},
}
SEPARADOR = ';'
SEPARADOR_DE_FONTES = ' || '
NOME_DO_MAPA = 'mapa_anonimizacao.json'
# Nota da observação que cita a sigla da camada (gravada em src/csvs.py) e a mesma nota anônima.
NOTA_SEM_RELACAO = f'professor do {CAMADA} sem relação identificada'
NOTA_SEM_RELACAO_ANONIMA = f'professor do {CODIGO_DA_CAMADA} sem relação identificada'
# Pedaços dos ids originais que não identificam ninguém ('EXT-L123...' -> 'EXT' e 'L123...').
PEDACOS_GENERICOS_DO_ID = {'EXT', 'PROV'}
# Pedaços com menos letras que isto são curtos demais para procurar ('PA' de 'UNIFEI - PA').
MENOR_PEDACO_PROCURADO = 3
# Um nome real só é procurado se tiver pelo menos duas palavras (uma palavra solta dá alarme falso).
MENOS_PALAVRAS_DE_UM_NOME = 2
# Quantos problemas são mostrados na tela (a contagem total aparece sempre).
PROBLEMAS_NA_TELA = 15


# ---------------------------------------------------------------- etapa inteira

def anonimizar_pasta(origem, destino, pasta_do_mapa):
    """Grava em 'destino' a cópia anônima dos 4 CSVs de 'origem' e devolve a lista de problemas."""
    if origem.resolve() == destino.resolve():
        raise ValueError('a pasta anônima precisa ser diferente da pasta dos CSVs originais')
    originais = ler_csvs(origem)
    mapas = montar_mapas(originais)
    destino.mkdir(parents=True, exist_ok=True)
    for chave, (colunas, linhas) in originais.items():
        gravar_csv(destino / ARQUIVOS[chave], colunas, trocar_linhas(chave, linhas, mapas))
    gravar_mapa(pasta_do_mapa / NOME_DO_MAPA, mapas)
    gravados = ler_csvs(destino)
    return conferir_colunas(originais, gravados) + procurar_residuos(originais, gravados)


def imprimir_resultado(problemas, destino, pasta_do_mapa):
    """Mostra onde ficaram os CSVs anônimos e o mapa, e os problemas das conferências, se houver."""
    print(f'   CSVs anônimos em {destino}')
    print(f'   mapa real -> código em {pasta_do_mapa / NOME_DO_MAPA} (não enviar)')
    if not problemas:
        print('   conferência: só as colunas de identificação mudaram e não sobrou nada real')
        return
    print(f'   ATENÇÃO: {len(problemas)} problema(s) na conferência; os primeiros:')
    for problema in problemas[:PROBLEMAS_NA_TELA]:
        print(f'   - {problema}')


# ---------------------------------------------------------------- leitura e gravação

def ler_csvs(pasta):
    """Lê os 4 CSVs da pasta e devolve {chave: (colunas, linhas)}, com as linhas como dicionários."""
    tabelas = {}
    for chave, nome in ARQUIVOS.items():
        with open(pasta / nome, encoding='utf-8-sig', newline='') as arquivo:
            leitor = csv.DictReader(arquivo)
            linhas = list(leitor)
            tabelas[chave] = (leitor.fieldnames, linhas)
    return tabelas


def gravar_mapa(caminho, mapas):
    """Grava o mapa real -> código em JSON (tem nomes e ids reais: guardar e nunca enviar)."""
    caminho.parent.mkdir(parents=True, exist_ok=True)
    with open(caminho, 'w', encoding='utf-8') as arquivo:
        json.dump(mapas, arquivo, ensure_ascii=False, indent=1)


# ---------------------------------------------------------------- mapas real -> código

def montar_mapas(tabelas):
    """Monta os mapas de ids, nomes e institutos; os dos textos são preenchidos durante a troca."""
    instituto_de = institutos_das_pessoas(tabelas)
    ids = ids_citados(tabelas)
    sem_instituto = sorted(ids - instituto_de.keys())
    if sem_instituto:
        raise ValueError(f'pesquisadores sem instituto conhecido: {sem_instituto[:5]}')
    institutos = mapa_de_institutos()
    return {'ids': mapa_de_ids(ids),
            'nomes': mapa_de_nomes(ids, instituto_de, institutos),
            'institutos': institutos,
            'textos': {coluna: {} for coluna in PREFIXO_DO_TEXTO}}


def ids_citados(tabelas):
    """Devolve o conjunto de todos os ids de pesquisador que aparecem em qualquer dos 4 CSVs."""
    ids = set()
    for linha in tabelas['completo'][1]:
        ids.add(linha['pesquisador_id'])
    for linha in tabelas['entrada'][1]:
        ids.add(linha['pesquisador_id'])
    for linha in tabelas['saida'][1]:
        ids.update((linha['id pesquisador 1'], linha['id pesquisador 2']))
    for linha in tabelas['atividades'][1]:
        ids.update(dividir(linha['ids_participantes']))
        ids.update(dividir(linha[COLUNA_IDS_DA_CAMADA]))
        ids.update(dividir(linha['registrado_no_cv_de']))
        for fonte in dividir_fontes(linha['fontes']):
            ids.add(dono_da_fonte(fonte))
    return ids


def institutos_das_pessoas(tabelas):
    """Devolve {id: sigla do instituto} juntando o que os CSVs dizem de cada pessoa."""
    instituto_de = {}
    for linha in tabelas['completo'][1] + tabelas['entrada'][1]:
        instituto_de[linha['pesquisador_id']] = linha['instituto']
    for linha in tabelas['atividades'][1]:
        ids = dividir(linha['ids_participantes'])
        siglas = dividir(linha['institutos_participantes'])
        for pessoa, sigla in zip(ids, siglas):
            instituto_de.setdefault(pessoa, sigla)
    return instituto_de


def mapa_de_ids(ids):
    """Numera os ids na ordem alfabética original ('P00001', 'P00002'...): a ordem não muda."""
    largura = len(str(len(ids)))
    mapa = {}
    for numero, id_real in enumerate(sorted(ids), start=1):
        mapa[id_real] = f'{PREFIXO_PESQUISADOR}{numero:0{largura}d}'
    return mapa


def mapa_de_institutos():
    """Devolve {sigla: código}: as mantidas ficam iguais, a camada vira INST-00 e as outras
    viram INST-01, INST-02..."""
    mapa = {sigla: sigla for sigla in sorted(INSTITUTOS_MANTIDOS)}
    mapa[CAMADA] = CODIGO_DA_CAMADA
    trocadas = sorted(set(SIGLA_POR_PASTA.values()) - INSTITUTOS_MANTIDOS - {CAMADA})
    for numero, sigla in enumerate(trocadas, start=1):
        mapa[sigla] = f'{PREFIXO_INSTITUTO}{numero:02d}'
    return mapa


def mapa_de_nomes(ids, instituto_de, institutos):
    """Dá a cada id um nome-código ('Docente INST-00 017', 'Externo 00042'), numerado por instituto."""
    contagem = collections.Counter()
    nomes = {}
    for id_real in sorted(ids):
        sigla = codigo_do_instituto(instituto_de[id_real], institutos)
        contagem[sigla] += 1
        if sigla == SIGLA_EXTERNO:
            nomes[id_real] = NOME_EXTERNO.format(contagem[sigla])
        else:
            nomes[id_real] = NOME_DOCENTE.format(sigla, contagem[sigla])
    return nomes


# ---------------------------------------------------------------- trocas de um valor

def codigo_do_instituto(sigla, institutos):
    """Troca a sigla pelo código; uma sigla fora de SIGLA_POR_PASTA para tudo (não pode vazar)."""
    if sigla not in institutos:
        raise ValueError(f"sigla de instituto desconhecida: '{sigla}' (inclua em SIGLA_POR_PASTA)")
    return institutos[sigla]


def codigo_do_texto(texto, coluna, mapas):
    """Troca um texto pelo código da coluna ('ALU-000001'); o mesmo texto ganha o mesmo código."""
    if not texto:
        return ''
    codigos = mapas['textos'][coluna]
    if texto not in codigos:
        codigos[texto] = f'{PREFIXO_DO_TEXTO[coluna]}{len(codigos) + 1:06d}'
    return codigos[texto]


def dividir(texto):
    """Recebe 'a;b;c' e devolve ['a', 'b', 'c']; texto vazio vira lista vazia."""
    return texto.split(SEPARADOR) if texto else []


def dividir_fontes(texto):
    """Recebe as fontes de uma atividade ('id:subtipo#n || ...') e devolve a lista delas."""
    return texto.split(SEPARADOR_DE_FONTES) if texto else []


def dono_da_fonte(fonte):
    """Recebe '394764:Artigo completo em periódico#15' e devolve o id do dono do currículo."""
    return fonte.split(':', 1)[0]


def trocar_ids(texto, mapas):
    """Troca cada id de uma lista 'id;id' pelo seu código."""
    return SEPARADOR.join(mapas['ids'][pessoa] for pessoa in dividir(texto))


def trocar_fonte(fonte, mapas):
    """Troca o id do dono do currículo no começo da fonte, mantendo o resto ('P00123:Artigo...#15')."""
    dono, resto = fonte.split(':', 1)
    return f"{mapas['ids'][dono]}:{resto}"


def trocar_ciape(ciape, mapas):
    """O SIAPE é o próprio id do docente: vira o mesmo código; um SIAPE solto vira 'SIAPE-...'."""
    if ciape in mapas['ids']:
        return mapas['ids'][ciape]
    return codigo_do_texto(ciape, 'ciape', mapas)


def trocar_tipo_de_relacao(tipo, mapas):
    """Troca as duas siglas do tipo de relação: 'IMC-IFQ' -> 'INST-00-INST-08'."""
    camada, parceiro = tipo.split('-', 1)
    institutos = mapas['institutos']
    return f'{codigo_do_instituto(camada, institutos)}-{codigo_do_instituto(parceiro, institutos)}'


# ---------------------------------------------------------------- trocas de uma linha

def trocar_linhas(chave, linhas, mapas):
    """Devolve as linhas de um dos 4 CSVs com os valores trocados (as originais não mudam)."""
    trocar = {'completo': trocar_completo, 'entrada': trocar_entrada,
              'saida': trocar_saida, 'atividades': trocar_atividades}[chave]
    return [trocar(dict(linha), mapas) for linha in linhas]


def trocar_completo(linha, mapas):
    """dataset_completo_UNIFEI: id, nome, instituto, SIAPE e link do Lattes."""
    id_real = linha['pesquisador_id']
    linha['pesquisador_id'] = mapas['ids'][id_real]
    linha['nome'] = mapas['nomes'][id_real]
    linha['instituto'] = codigo_do_instituto(linha['instituto'], mapas['institutos'])
    linha['ciape'] = trocar_ciape(linha['ciape'], mapas)
    linha['lattes_url'] = URL_NEUTRA.format(linha['pesquisador_id']) if linha['lattes_url'] else ''
    return linha


def trocar_entrada(linha, mapas):
    """dataset_entrada: nome, instituto, id do vértice e a nota da observação que cita a camada
    (as listas de atividades não mudam)."""
    id_real = linha['pesquisador_id']
    linha['nome do pesquisador'] = mapas['nomes'][id_real]
    linha['instituto'] = codigo_do_instituto(linha['instituto'], mapas['institutos'])
    linha['pesquisador_id'] = mapas['ids'][id_real]
    linha['observacao'] = trocar_observacao(linha['observacao'])
    return linha


def trocar_observacao(texto):
    """Troca a sigla da camada na nota 'professor do IMC sem relação identificada'."""
    partes = texto.split('; ')
    return '; '.join(NOTA_SEM_RELACAO_ANONIMA if parte == NOTA_SEM_RELACAO else parte
                     for parte in partes)


def trocar_saida(linha, mapas):
    """dataset_saida: nome, instituto e id dos dois pesquisadores, e o tipo de relação."""
    for numero in (1, 2):
        id_real = linha[f'id pesquisador {numero}']
        linha[f'id pesquisador {numero}'] = mapas['ids'][id_real]
        linha[f'nome do pesquisador {numero}'] = mapas['nomes'][id_real]
        coluna = f'instituto pesquisador {numero}'
        linha[coluna] = codigo_do_instituto(linha[coluna], mapas['institutos'])
    linha['tipo de relacao'] = trocar_tipo_de_relacao(linha['tipo de relacao'], mapas)
    return linha


def trocar_atividades(linha, mapas):
    """dataset_atividades: título, DOI, registro, participantes, nomes soltos e fontes."""
    ids = dividir(linha['ids_participantes'])
    linha['titulo'] = linha['id_atividade'] if linha['titulo'] else ''
    for coluna in ('doi', 'numero_registro', 'aluno_ou_candidato', 'chave_deduplicacao'):
        linha[coluna] = codigo_do_texto(linha[coluna], coluna, mapas)
    linha['ids_participantes'] = SEPARADOR.join(mapas['ids'][pessoa] for pessoa in ids)
    linha['nomes_participantes'] = SEPARADOR.join(mapas['nomes'][pessoa] for pessoa in ids)
    linha['institutos_participantes'] = SEPARADOR.join(
        codigo_do_instituto(sigla, mapas['institutos'])
        for sigla in dividir(linha['institutos_participantes']))
    linha[COLUNA_IDS_DA_CAMADA] = trocar_ids(linha[COLUNA_IDS_DA_CAMADA], mapas)
    linha['nomes_nao_resolvidos'] = SEPARADOR.join(
        codigo_do_texto(nome, 'nomes_nao_resolvidos', mapas)
        for nome in dividir(linha['nomes_nao_resolvidos']))
    linha['registrado_no_cv_de'] = trocar_ids(linha['registrado_no_cv_de'], mapas)
    linha['fontes'] = SEPARADOR_DE_FONTES.join(
        trocar_fonte(fonte, mapas) for fonte in dividir_fontes(linha['fontes']))
    return linha


# ---------------------------------------------------------------- conferência 1: colunas

def conferir_colunas(originais, gravados):
    """Confere que os CSVs anônimos têm as mesmas colunas e linhas e que só as trocadas mudaram."""
    problemas = []
    for chave, (colunas, linhas) in originais.items():
        colunas_gravadas, linhas_gravadas = gravados[chave]
        if colunas != colunas_gravadas or len(linhas) != len(linhas_gravadas):
            problemas.append(f'{ARQUIVOS[chave]}: colunas ou número de linhas diferentes')
            continue
        fixas = [coluna for coluna in colunas if coluna not in COLUNAS_TROCADAS[chave]]
        for numero, (original, gravada) in enumerate(zip(linhas, linhas_gravadas), start=2):
            for coluna in fixas:
                if original[coluna] != gravada[coluna]:
                    problemas.append(f'{ARQUIVOS[chave]}, linha {numero}: '
                                     f'"{coluna}" mudou e não devia')
    return problemas


# ---------------------------------------------------------------- conferência 2: resíduos

def procurar_residuos(originais, gravados):
    """Procura nos CSVs anônimos qualquer id, sigla, palavra ou nome que veio dos originais."""
    pedacos = pedacos_proibidos(originais)
    nomes = nomes_proibidos(originais)
    maior_nome = max((len(nome.split()) for nome in nomes), default=0)
    problemas = []
    for chave, (colunas, linhas) in gravados.items():
        for numero, linha in enumerate(linhas, start=2):
            for coluna in colunas:
                achado = residuo_no_texto(linha[coluna], pedacos, nomes, maior_nome)
                if achado:
                    problemas.append(f'{ARQUIVOS[chave]}, linha {numero}, "{coluna}": '
                                     f'sobrou "{achado}"')
    return problemas


def pedacos_proibidos(originais):
    """Devolve as palavras que não podem aparecer: pedaços dos ids, números do Lattes e siglas."""
    pedacos = set(PALAVRAS_PROIBIDAS)
    for id_real in ids_citados(originais):
        pedacos.update(normalizar(id_real).split())
    for linha in originais['completo'][1]:
        pedacos.update(normalizar(linha['ciape']).split())
        pedacos.update(palavra for palavra in normalizar(linha['lattes_url']).split()
                       if palavra.isdigit())
    for sigla in set(SIGLA_POR_PASTA.values()) - INSTITUTOS_MANTIDOS:
        pedacos.update(normalizar(sigla).split())
    pedacos -= PEDACOS_GENERICOS_DO_ID
    return {pedaco for pedaco in pedacos if len(pedaco) >= MENOR_PEDACO_PROCURADO}


def nomes_proibidos(originais):
    """Devolve os nomes reais normalizados ('SILVA L C'): pesquisadores, alunos e nomes soltos."""
    textos = [linha['nome'] for linha in originais['completo'][1]]
    textos += [linha['nome do pesquisador'] for linha in originais['entrada'][1]]
    for linha in originais['atividades'][1]:
        textos += dividir(linha['nomes_participantes'])
        textos += dividir(linha['nomes_nao_resolvidos'])
        textos.append(linha['aluno_ou_candidato'])
    nomes = {normalizar(texto) for texto in textos}
    return {nome for nome in nomes if len(nome.split()) >= MENOS_PALAVRAS_DE_UM_NOME}


def residuo_no_texto(texto, pedacos, nomes, maior_nome):
    """Devolve o primeiro pedaço ou nome proibido achado no texto, ou '' se o texto está limpo."""
    palavras = normalizar(texto).split()
    for palavra in palavras:
        if palavra in pedacos:
            return palavra
    for tamanho in range(MENOS_PALAVRAS_DE_UM_NOME, min(maior_nome, len(palavras)) + 1):
        for inicio in range(len(palavras) - tamanho + 1):
            trecho = ' '.join(palavras[inicio:inicio + tamanho])
            if trecho in nomes:
                return trecho
    return ''
