// Câmera: transformação mundo → tela, zoom, enquadramento e centralização animados
// (interpolação do centro e de log(k)).
import { N } from '../../core/model';
import { camera, emit } from '../../core/state';
import { getView } from '../../core/selectors';

const K_MAX = 20;
/** Até onde dá para afastar: a rede inteira (com o anel) ocupando esta fração da tela. */
const AFASTAR_ATE = 0.5;

/** Zoom mínimo, calculado a partir do tamanho da rede e da tela (e não um valor fixo). */
function kMin(): number {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const p of N) { x0 = Math.min(x0, p.ax); x1 = Math.max(x1, p.ax); y0 = Math.min(y0, p.ay); y1 = Math.max(y1, p.ay); }
  if (!camera.W || !(x1 > x0) || !(y1 > y0)) return 0.02;
  return Math.min(camera.W / (x1 - x0), camera.H / (y1 - y0)) * AFASTAR_ATE;
}
const clampK = (k: number): number => Math.max(kMin(), Math.min(K_MAX, k));
const reduced = (): boolean => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/** Margens fixas do enquadramento no computador: HUD no topo, controles embaixo. */
const MARGEM_PC = { topo: 86, base: 40, lado: 70 };
/** Distância mínima (px) da borda da área livre para um ponto contar como visível. */
const FOLGA_VISIVEL_Y = 16, FOLGA_VISIVEL_X = 24;

/** Faixas da tela cobertas por elementos flutuantes (barra do topo e painel inferior, no celular). */
export type Margens = { topo: number; base: number; lado: number };
/** Em null (computador), o enquadramento usa MARGEM_PC e o centro da tela. */
let margens: Margens | null = null;
export function definirMargens(m: Margens | null): void { margens = m; }
/** Centro vertical da área livre da tela (descontando a barra do topo e o painel inferior). */
const centroLivreY = (): number => (margens ? (margens.topo + camera.H - margens.base) / 2 : camera.H / 2);

export const sx = (x: number): number => x * camera.k + camera.tx;
export const sy = (y: number): number => y * camera.k + camera.ty;

let raf = 0;
/** Anima até o zoom k com o ponto do mundo (cx, cy) no centro da tela. */
function animateTo(k: number, cx: number, cy: number, ms = 320): void {
  cancelAnimationFrame(raf);
  k = clampK(k);
  const k0 = camera.k, c0x = (camera.W / 2 - camera.tx) / camera.k, c0y = (camera.H / 2 - camera.ty) / camera.k;
  const apply = (kk: number, x: number, y: number): void => {
    camera.k = kk; camera.tx = camera.W / 2 - kk * x; camera.ty = camera.H / 2 - kk * y; emit('view');
  };
  if (ms <= 0 || reduced()) { apply(k, cx, cy); return; }
  const t0 = performance.now(), l0 = Math.log(k0), l1 = Math.log(k);
  const step = (t: number): void => {
    const p = Math.min(1, (t - t0) / ms), e = 1 - (1 - p) ** 3;
    apply(Math.exp(l0 + (l1 - l0) * e), c0x + (cx - c0x) * e, c0y + (cy - c0y) * e);
    if (p < 1) raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
}

export function stopCamera(): void { cancelAnimationFrame(raf); }

/** Zoom a partir do centro da tela. */
export function zoomBy(f: number): void {
  animateTo(camera.k * f, (camera.W / 2 - camera.tx) / camera.k, (camera.H / 2 - camera.ty) / camera.k, 220);
}

/** Zoom imediato mantendo fixo o ponto da tela (mx, my) — roda do mouse. */
export function zoomAt(mx: number, my: number, f: number): void {
  const nk = clampK(camera.k * f);
  camera.tx = mx - ((mx - camera.tx) * nk) / camera.k;
  camera.ty = my - ((my - camera.ty) * nk) / camera.k;
  camera.k = nk;
  emit('view');
}

/** Enquadra os nós visíveis (ou as posições de repouso, durante uma transição de layout). */
export function fitView(ms = 380, useAnchors = false): void {
  const v = getView();
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, n = 0;
  N.forEach((p) => {
    if (!v.nOn[p.i]) return;
    const x = useAnchors ? p.ax : p.x, y = useAnchors ? p.ay : p.y;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); n++;
  });
  if (!n) return;
  // Margem para o HUD (topo) e para os controles (embaixo); no celular, para a barra e o painel.
  const m = margens ?? MARGEM_PC;
  const padX = m.lado, padTop = m.topo, padBot = m.base;
  const w = Math.max(x1 - x0, 1), h = Math.max(y1 - y0, 1);
  let k = Math.min((camera.W - 2 * padX) / w, (camera.H - padTop - padBot) / h);
  if (n === 1) k = Math.max(camera.k, 1);
  k = Math.min(k, 3);
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2 - (padTop - padBot) / 2 / k;
  animateTo(k, cx, cy, ms);
}

/** Leva o ponto do mundo (x, y) ao centro da área livre da tela, mantendo o zoom atual. */
function centralizarPonto(x: number, y: number): void {
  animateTo(camera.k, x, y + (camera.H / 2 - centroLivreY()) / camera.k, 380);
}

/** Centraliza um nó mantendo o zoom atual. */
export function centerOn(i: number): void {
  const n = N[i];
  if (n) centralizarPonto(n.x, n.y);
}

/** Indica se o ponto do mundo aparece na área livre (fora da barra do topo e do painel inferior). */
function pontoVisivel(p: { x: number; y: number }, m: Margens): boolean {
  const x = sx(p.x), y = sy(p.y);
  return y >= m.topo + FOLGA_VISIVEL_Y && y <= camera.H - m.base - FOLGA_VISIVEL_Y
    && x >= FOLGA_VISIVEL_X && x <= camera.W - FOLGA_VISIVEL_X;
}

/** No celular: se algum dos pontos (um nó, ou as duas pontas de uma aresta) estiver escondido
 *  atrás da barra ou do painel, centraliza o meio deles na área livre. */
export function garantirVisivel(pontos: { x: number; y: number }[]): void {
  const m = margens;
  if (!m || !pontos.length || pontos.every((p) => pontoVisivel(p, m))) return;
  const meioX = pontos.reduce((s, p) => s + p.x, 0) / pontos.length;
  const meioY = pontos.reduce((s, p) => s + p.y, 0) / pontos.length;
  centralizarPonto(meioX, meioY);
}
