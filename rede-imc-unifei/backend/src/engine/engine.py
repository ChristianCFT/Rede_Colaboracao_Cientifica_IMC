"""Lê os CSVs, monta o grafo com o NetworkX, calcula posições e pesos e devolve o conteúdo do grafo.json.

Dois conjuntos de pesquisadores, sempre separados:
  - rede principal: os vértices de dataset_entrada_IMC e suas relações (o recorte original);
  - sem colaboração: pesquisadores de dataset_completo_UNIFEI fora da rede principal e sem relação
    direta com nenhum pesquisador do IMC. São só vértices, sem relações (ver loaders e layout.anel).
"""
from dataclasses import dataclass

from src.config import CAMADA, COR_GRUPO, DIMN, PALETA
from src.engine import layout, loaders, peso


@dataclass(frozen=True)
class Universo:
    """Pesquisadores, relações, graus e posições (layout livre e por área) de um dos conjuntos."""
    nos: dict
    arestas: dict
    grau: dict
    pos_livre: dict
    pos_area: dict

    def node(self, k: str) -> dict:
        """Dados de um pesquisador como aparecem no grafo.json."""
        v, p, q = self.nos[k], self.pos_livre[k], self.pos_area[k]
        return dict(id=k, label=v['label'], instituto=v['instituto'], area=v['area'], grupo=v['grupo'],
                    comp=bool(v['comp']), mat=bool(v['mat']), grau=int(self.grau.get(k, 0)), lattes_url=v['lattes'],
                    x=_coord(p[0]), y=_coord(p[1]), x_area=_coord(q[0]), y_area=_coord(q[1]))

    def com_atividades(self) -> dict:
        """Relações com pelo menos uma atividade em comum (as únicas que vão para o grafo.json)."""
        return {k: e for k, e in self.arestas.items() if sum(e['vc']) >= 1}


def _coord(valor: float) -> float:
    return round(float(valor), 1)


def _aresta(k: tuple, e: dict, maiores: list[int]) -> dict:
    """Dados de uma relação como aparecem no grafo.json."""
    contagem = [int(c) for c in e['vc']]
    return dict(source=k[0], target=k[1], tipo_relacao=e['tipo'], vetor_contagem=contagem, vetor_bruto=e['vb'],
                soma_bruta=sum(contagem), peso=round(float(peso.peso_da_relacao(e['vc'], maiores)), 6))


def _atividades_usadas(arestas: dict, atividades: dict) -> dict:
    """Ano e título só das atividades citadas pelas relações, em ordem de código."""
    usadas = sorted({i for e in arestas.values() for ids in e['vb'] for i in ids})
    return {i: dict(ano=atividades[i]['ano'], titulo=atividades[i]['titulo']) for i in usadas if i in atividades}


def _conteudo(principal: Universo, sem_colab: Universo, atividades: dict, maiores: list[int]) -> dict:
    """Junta tudo o que o frontend lê do grafo.json."""
    ed = principal.com_atividades()
    com_aresta = {x for k in ed for x in k}
    nos = [k for k, v in principal.nos.items() if k in com_aresta or v['instituto'] == CAMADA]
    return dict(nodes=[principal.node(k) for k in nos], edges=[_aresta(k, e, maiores) for k, e in ed.items()],
                sem_colaboracao=[sem_colab.node(k) for k in sem_colab.nos],
                atividades=_atividades_usadas(ed, atividades),
                camada=CAMADA, paleta=PALETA, cores_grupo=COR_GRUPO, dimensoes=DIMN,
                peso=dict(alfas=peso.alfas_em_ordem(), referencias=[int(m) for m in maiores]))


def montar_grafo() -> dict:
    """Executa todo o cálculo (leva cerca de 1 minuto) e devolve o conteúdo do grafo.json."""
    d = loaders.carregar()
    urls = loaders.lattes(d['unifei'])

    nos = loaders.vertices(d['entrada'], urls)
    arestas = loaders.arestas(d['saida'], nos)
    G = loaders.grafo(nos, arestas)
    principal = Universo(nos, arestas, dict(G.degree()), layout.livre(nos, G), layout.por_area(nos, G))

    extra = loaders.sem_colaboracao(d['unifei'], nos, d['saida'], urls)
    sem_colab = Universo(extra, {}, {}, layout.anel(extra, principal.pos_livre), layout.anel(extra, principal.pos_area))

    acts = loaders.atividades(d['atividades'])
    maiores = peso.referencias(principal.com_atividades())  # base comum: todas as relações do grafo.json
    return _conteudo(principal, sem_colab, acts, maiores)
