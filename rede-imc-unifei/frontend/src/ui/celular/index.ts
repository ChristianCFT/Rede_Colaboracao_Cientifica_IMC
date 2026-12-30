// Layout de celular: barra flutuante no topo, gaveta de filtros (a barra lateral esquerda) e painel
// inferior de detalhes (o painel direito). No computador nada disto aparece e o layout de 3 colunas
// fica igual. Quem decide quando o layout é de celular é o styles/celular.css (ver tela.ts).
import { on } from '../../core/state';
import { iniciarBarra, pintarContagens } from './barra';
import { fecharGaveta, iniciarGaveta } from './gaveta';
import { ajustarPainelATela, atualizarMargens, iniciarPainel, painelAoSelecionar } from './painel';
import { modoCelular } from './tela';

/** Troca celular ↔ computador, rotação e teclado: no computador a gaveta fecha; o painel se reajusta. */
function ajustarATela(): void {
  if (!modoCelular()) fecharGaveta();
  ajustarPainelATela();
}

export function iniciarCelular(): void {
  iniciarGaveta();
  iniciarPainel();
  iniciarBarra();
  // Escolheu um pesquisador ou uma aresta (no grafo, na busca ou no painel): fecha a gaveta e mostra o painel.
  on('selection', () => {
    if (!modoCelular()) return;
    fecharGaveta();
    painelAoSelecionar();
  });
  on('filters', () => {
    pintarContagens();
    // O HUD muda de altura com os filtros (quebra de linha): recalcula as margens da câmera.
    if (modoCelular()) atualizarMargens();
  });
  window.addEventListener('resize', ajustarATela);
  window.visualViewport?.addEventListener('resize', ajustarATela);
  ajustarATela();
}
