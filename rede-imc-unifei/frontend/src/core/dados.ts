// Leitura do grafo.json (gerado por backend/gerar_grafo.py) e o formato dos dados que ele traz.

export interface NodeDTO {
  id: string; label: string; instituto: string; area: string; grupo: string; comp: boolean; mat: boolean;
  grau: number; lattes_url: string;
  x: number; y: number; x_area: number; y_area: number;
}
export interface EdgeDTO {
  source: string; target: string; tipo_relacao: string;
  vetor_contagem: number[]; vetor_bruto: string[][]; soma_bruta: number;
  /** Peso normalizado da colaboração (0 a 1), com todas as atividades da dupla. */
  peso: number;
}
/** Parâmetros para recalcular o peso no recorte: α e maior contagem de cada dimensão na rede. */
export interface PesoDTO { alfas: number[]; referencias: number[] }
export interface AtividadeDTO { ano: string; titulo: string }
export interface GraphDTO {
  nodes: NodeDTO[]; edges: EdgeDTO[];
  /** Pesquisadores sem colaboração direta com o IMC: só vértices, sem relações. */
  sem_colaboracao: NodeDTO[];
  atividades: Record<string, AtividadeDTO>;
  /** Sigla do instituto central como aparece nos dados ('IMC' ou, nos dados anônimos, 'INST-00'). */
  camada: string;
  paleta: Record<string, string>; cores_grupo: Record<string, string>; dimensoes: string[];
  peso: PesoDTO;
}
/** Endereço do arquivo, relativo à página (o Vite copia frontend/public/ para o build). */
const ARQUIVO_GRAFO = `${import.meta.env.BASE_URL}data/grafo.json`;

/** Baixa e devolve o grafo inteiro: pesquisadores, relações, atividades, cores e parâmetros do peso. */
export async function carregarGrafo(): Promise<GraphDTO> {
  const r = await fetch(ARQUIVO_GRAFO).catch(() => null);
  if (!r?.ok) throw new Error('Não foi possível ler data/grafo.json. Gere o arquivo com python gerar_grafo.py, dentro de backend/.');
  return (await r.json()) as GraphDTO;
}
