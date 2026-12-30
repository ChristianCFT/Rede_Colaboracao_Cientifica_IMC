// Gaveta de filtros: no celular, a barra lateral esquerda entra pela esquerda sobre o grafo, com um
// fundo escurecido atrás. Enquanto ela está aberta, o resto da página fica inativo (inert), então o
// Tab não vai parar no grafo escondido.
import { $ } from '../../core/dom';

/** Partes da página que ficam inativas atrás da gaveta aberta (o fundo escurecido continua clicável). */
const atrasDaGaveta = (): HTMLElement[] => [$('mbar'), document.querySelector('main')!, $('sheet')];

export const gavetaAberta = (): boolean => document.body.classList.contains('drawer-open');

function marcarGaveta(aberta: boolean): void {
  document.body.classList.toggle('drawer-open', aberta);
  $('mFiltros').setAttribute('aria-expanded', String(aberta));
  for (const el of atrasDaGaveta()) el.inert = aberta;
}

/** Abre a gaveta. Com focarDentro, o foco vai para o botão de fechar (a busca foca o próprio campo). */
export function abrirGaveta(focarDentro = true): void {
  marcarGaveta(true);
  if (focarDentro) $('drawerClose').focus({ preventScroll: true });
}

/** Fecha a gaveta. Se o foco estava dentro dela, volta para o botão Filtros (o que também fecha o teclado). */
export function fecharGaveta(): void {
  if (!gavetaAberta()) return;
  const focoDentro = $('filtros').contains(document.activeElement);
  marcarGaveta(false);
  if (focoDentro) $('mFiltros').focus({ preventScroll: true });
}

export function iniciarGaveta(): void {
  $('drawerClose').addEventListener('click', fecharGaveta);
  $('drawerOk').addEventListener('click', fecharGaveta);
  $('mback').addEventListener('click', fecharGaveta);
  // Esc dentro da gaveta só fecha a gaveta: não chega ao atalho do canvas, que limparia a seleção.
  $('filtros').addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !gavetaAberta()) return;
    e.stopPropagation();
    fecharGaveta();
  });
}
