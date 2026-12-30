// Painel inferior de detalhes (o painel direito do computador): fechado, meia tela ou tela cheia.
// Abre na metade ao tocar num pesquisador ou numa aresta; o pegador alterna metade ↔ cheia e pode ser
// arrastado (solta na altura mais próxima; puxado bem para baixo, fecha). A câmera recebe as faixas
// cobertas pela barra e pelo painel para enquadrar e centralizar na parte livre da tela.
import { $ } from '../../core/dom';
import { E, N } from '../../core/model';
import { camera, selection } from '../../core/state';
import { definirMargens, garantirVisivel } from '../../graph/interaction/camera';
import { clearSelection } from '../../graph/interaction/selection';
import { alturaTela, fracaoMetade, modoCelular } from './tela';

type Altura = 'fechado' | 'metade' | 'cheio';

/** Espaço (px) entre a barra do topo e o painel em tela cheia. */
const FOLGA_SOB_BARRA = 8;
/** Folgas (px) das margens da câmera: abaixo da barra ou do HUD, acima do painel (botões flutuantes) e nas laterais. */
const FOLGA_TOPO = 14, FOLGA_BASE = 64, FOLGA_LADO = 24;
/** Nas contas da câmera, o painel nunca cobre mais que esta fração da área do grafo. */
const BASE_MAX = 0.8;
/** Menor altura (px) do painel durante o arraste do pegador. */
const ALTURA_MIN_ARRASTE = 60;
/** Soltar o pegador abaixo desta fração da meia altura fecha o painel. */
const FECHA_ABAIXO = 0.55;
/** Arraste do pegador menor que isto (px) conta como toque. */
const TOQUE_PEGADOR = 6;
/** Espera (ms) a animação do painel (.25s no celular.css) antes de trazer a seleção para a área livre. */
const ESPERA_ANIMACAO = 280;

let altura: Altura = 'fechado';
/** Painel aberto pelo botão Resumo: continua aberto mesmo sem seleção. */
let pedidoPeloBotao = false;

const temSelecao = (): boolean => selection.node >= 0 || selection.edge >= 0;
const fundoDaBarra = (): number => $('mbar').getBoundingClientRect().bottom;

function alturaEmPx(a: Altura): number {
  if (a === 'fechado') return 0;
  if (a === 'cheio') return Math.round(alturaTela() - fundoDaBarra() - FOLGA_SOB_BARRA);
  return Math.round(alturaTela() * fracaoMetade());
}

/** Atualiza a altura usada pelos controles flutuantes (--sheet-h) e as margens da câmera. */
export function atualizarMargens(): void {
  const body = document.body;
  if (!modoCelular()) { definirMargens(null); body.style.removeProperty('--sheet-h'); return; }
  const h = alturaEmPx(altura);
  body.style.setProperty('--sheet-h', `${h}px`);
  // Com o painel aberto o HUD some (celular.css): a área livre começa logo abaixo da barra.
  const topo = altura === 'fechado' ? Math.max(fundoDaBarra(), $('hud').getBoundingClientRect().bottom) : fundoDaBarra();
  definirMargens({ topo: topo + FOLGA_TOPO, base: Math.min(h, camera.H * BASE_MAX) + FOLGA_BASE, lado: FOLGA_LADO });
}

function mudarPainel(a: Altura): void {
  altura = a;
  const body = document.body;
  body.classList.toggle('sheet-open', a !== 'fechado');
  body.classList.toggle('sheet-full', a === 'cheio');
  $('sheet').style.height = a === 'fechado' ? '' : `${alturaEmPx(a)}px`;
  $('mResumo').setAttribute('aria-expanded', String(a !== 'fechado'));
  if (a === 'fechado') pedidoPeloBotao = false;
  atualizarMargens();
}

/** Fecha o painel e limpa a seleção, se houver (fechar = "terminei de olhar"). */
function fecharPainel(): void {
  mudarPainel('fechado');
  if (temSelecao()) clearSelection();
}

const alternarAltura = (): void => mudarPainel(altura === 'cheio' ? 'metade' : 'cheio');

/** Botão Resumo: abre na metade (mesmo sem seleção) ou fecha. */
export function alternarResumo(): void {
  if (altura !== 'fechado') { mudarPainel('fechado'); return; }
  mudarPainel('metade');
  pedidoPeloBotao = true;
}

/** Traz a seleção (o nó, ou as duas pontas da aresta) para fora de trás do painel, depois da animação. */
function revelarSelecao(): void {
  const aresta = selection.edge >= 0 ? E[selection.edge] : undefined;
  const ids = selection.node >= 0 ? [selection.node] : aresta ? [aresta.a, aresta.b] : [];
  const pontos = ids.flatMap((i) => (N[i] ? [N[i]] : []));
  if (pontos.length) window.setTimeout(() => garantirVisivel(pontos), ESPERA_ANIMACAO);
}

/** Com seleção: abre o painel na metade e mostra o selecionado. Sem seleção: fecha (a não ser que o Resumo o tenha aberto). */
export function painelAoSelecionar(): void {
  if (temSelecao()) {
    if (altura === 'fechado') mudarPainel('metade');
    revelarSelecao();
  } else if (!pedidoPeloBotao) mudarPainel('fechado');
}

/** Depois do arraste: puxado bem para baixo fecha; senão vai para a metade ou a tela cheia, a mais próxima. */
function soltarNaAlturaMaisProxima(h: number): void {
  const metade = alturaEmPx('metade'), cheio = alturaEmPx('cheio');
  if (h < metade * FECHA_ABAIXO) { fecharPainel(); return; }
  mudarPainel(Math.abs(h - cheio) < Math.abs(h - metade) ? 'cheio' : 'metade');
}

/** Pegador: tocar alterna metade ↔ cheia; arrastar muda a altura e solta na mais próxima. */
function ligarPegador(): void {
  const sheet = $('sheet'), pegador = $('sheetHandle');
  let arraste: { y: number; h: number; andou: number } | null = null;
  pegador.addEventListener('pointerdown', (e) => {
    if ((e.target as HTMLElement).closest('#sheetClose')) return;
    arraste = { y: e.clientY, h: sheet.getBoundingClientRect().height, andou: 0 };
    pegador.setPointerCapture(e.pointerId);
    sheet.classList.add('dragging');
  });
  pegador.addEventListener('pointermove', (e) => {
    if (!arraste) return;
    const dy = e.clientY - arraste.y;
    arraste.andou = Math.max(arraste.andou, Math.abs(dy));
    sheet.style.height = `${Math.max(ALTURA_MIN_ARRASTE, Math.min(alturaEmPx('cheio'), arraste.h - dy))}px`;
  });
  const soltar = (e: PointerEvent): void => {
    if (!arraste) return;
    const andou = arraste.andou;
    arraste = null;
    sheet.classList.remove('dragging');
    if (pegador.hasPointerCapture(e.pointerId)) pegador.releasePointerCapture(e.pointerId);
    if (andou < TOQUE_PEGADOR) alternarAltura();
    else soltarNaAlturaMaisProxima(sheet.getBoundingClientRect().height);
  };
  pegador.addEventListener('pointerup', soltar);
  pegador.addEventListener('pointercancel', soltar);
  // Pelo teclado, Enter ou Espaço no pegador também alternam a altura.
  $('sheetGrab').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); alternarAltura(); }
  });
}

/** Reajusta o painel à tela (rotação, teclado, janela redimensionada). No computador, volta ao normal. */
export function ajustarPainelATela(): void {
  if (!modoCelular()) {
    document.body.classList.remove('sheet-open', 'sheet-full');
    $('sheet').style.height = '';
    altura = 'fechado';
    pedidoPeloBotao = false;
  } else if (altura !== 'fechado') {
    $('sheet').style.height = `${alturaEmPx(altura)}px`;
  }
  atualizarMargens();
}

export function iniciarPainel(): void {
  ligarPegador();
  $('sheetClose').addEventListener('click', fecharPainel);
}
