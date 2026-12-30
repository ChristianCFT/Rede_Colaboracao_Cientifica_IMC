// Barra flutuante do topo (só no celular): Filtros (com quantos filtros estão ativos), busca e Resumo.
// Também escreve no botão do rodapé da gaveta quantos pesquisadores aparecem com os filtros atuais.
import { $, fmt } from '../../core/dom';
import { getView } from '../../core/selectors';
import { active } from '../sidebar/filterSummary';
import { abrirGaveta } from './gaveta';
import { alternarResumo } from './painel';

/** Atualiza o número no botão Filtros e o texto "Ver N pesquisadores" do rodapé da gaveta. */
export function pintarContagens(): void {
  const visiveis = getView().stats.nodes;
  $('drawerOk').textContent = `Mostrar ${fmt(visiveis)} ${visiveis === 1 ? 'pesquisador' : 'pesquisadores'}`;
  const ativos = active().length;
  const selo = $('mBadge');
  selo.hidden = ativos === 0;
  selo.textContent = String(ativos);
  $('mFiltros').setAttribute('aria-label', ativos ? `Filtros (${ativos} ativos)` : 'Filtros');
}

/** Lupa: abre a gaveta já no campo de busca. O foco precisa acontecer dentro do toque, senão o teclado
 *  do iPhone não abre. */
function abrirBusca(): void {
  abrirGaveta(false);
  $('filtros').scrollTop = 0;
  $<HTMLInputElement>('q').focus({ preventScroll: true });
}

export function iniciarBarra(): void {
  $('mFiltros').addEventListener('click', () => abrirGaveta());
  $('mBusca').addEventListener('click', abrirBusca);
  $('mResumo').addEventListener('click', alternarResumo);
  pintarContagens();
}
