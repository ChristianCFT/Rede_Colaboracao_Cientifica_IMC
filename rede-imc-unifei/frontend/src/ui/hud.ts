// HUD de KPIs no topo do canvas. Os indicadores representam sempre a rede principal do IMC (os
// pesquisadores sem colaboração não entram; o resumo do painel direito avisa isso).
import { $, fmt, fmt1 } from '../core/dom';
import { MAIN_EDGES, MAIN_NODES } from '../core/model';
import { on } from '../core/state';
import { getView } from '../core/selectors';

const kpi = (label: string, short: string, value: string): string =>
  `<div class="kpi"><span class="kl"><span class="kl-l">${label}</span><span class="kl-s">${short}</span></span><span class="kv">${value}</span></div>`;

export function initHUD(): void {
  const el = $('hud');
  let last = '';
  const paint = (): void => {
    const s = getView().stats;
    const html =
      kpi('Pesquisadores visíveis', 'Pesquisadores', `<b>${fmt(s.nodes)}</b><span class="of">/ ${fmt(MAIN_NODES)}</span>`) +
      kpi('Conexões ativas', 'Conexões', `<b>${fmt(s.edges)}</b><span class="of">/ ${fmt(MAIN_EDGES)}</span>`) +
      kpi('Grau médio', 'Grau médio', `<b>${fmt1(s.avgDegree)}</b><span class="of">parceiros/nó</span>`);
    if (html !== last) { el.innerHTML = html; last = html; }
  };
  on('filters', paint);
  paint();
}
