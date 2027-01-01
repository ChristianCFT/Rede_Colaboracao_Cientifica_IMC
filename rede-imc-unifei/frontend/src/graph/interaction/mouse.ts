// Mouse, toque e teclado no canvas: zoom, pan, arrastar nós, hover (holofote + tooltip) e clique.
// No toque: um dedo arrasta a tela, dois dedos dão zoom (pinça), toque seleciona com um alvo maior,
// tocar e segurar sobre um nó passa a arrastá-lo e toque duplo no vazio enquadra a rede.
import { $, esc, fmt } from '../../core/dom';
import { E, N } from '../../core/model';
import { camera, display, emit, selection, setPeso } from '../../core/state';
import { getView } from '../../core/selectors';
import { dragEnd, dragMove, dragStart } from '../physics';
import { nodeRadius } from '../render/nodes';
import { cv } from '../render/scene';
import { fitView, stopCamera, sx, sy, zoomAt, zoomBy } from './camera';
import { clearSelection, pickEdge, pickNode } from './selection';

/** Andou mais que isto (px) desde que apertou: virou arraste (de nó ou da tela), não clique. */
const ARRASTE_MIN = 4;
/** No dedo, um toque ainda conta como clique até andar isto (px): o dedo treme mais que o mouse. */
const CLIQUE_DEDO = 10;
/** Alvo extra do dedo sobre um nó (px) e distância máxima até uma aresta, no mouse e no dedo. */
const FOLGA_DEDO_NO = 10, ALVO_ARESTA_MOUSE = 5, ALVO_ARESTA_DEDO = 12;
/** Segurar o dedo parado (andando no máximo SEGURAR_PX) sobre um nó por SEGURAR_MS passa a arrastar o nó. */
const SEGURAR_MS = 380, SEGURAR_PX = 8, VIBRAR_MS = 15;
/** Dois toques no vazio dentro deste tempo e desta distância enquadram a rede. */
const TOQUE_DUPLO_MS = 320, TOQUE_DUPLO_PX = 30;

/** O último ponteiro que apertou o canvas foi dedo ou caneta (alvos maiores, sem hover). */
let dedo = false;

/** Indica se o evento veio de toque (o contextmenu do toque longo é PointerEvent no Chrome; no Firefox, não). */
const veioDoToque = (e: MouseEvent): boolean =>
  typeof PointerEvent !== 'undefined' && e instanceof PointerEvent ? e.pointerType === 'touch' || e.pointerType === 'pen' : dedo;

function nodeAt(mx: number, my: number): number {
  const v = getView(), r = nodeRadius() + (dedo ? FOLGA_DEDO_NO : 0);
  let b = -1, bd = 1e9;
  for (const n of N) {
    if (!v.nOn[n.i]) continue;
    const d = Math.hypot(sx(n.x) - mx, sy(n.y) - my);
    if (d < r + 4 && d < bd) { bd = d; b = n.i; }
  }
  return b;
}

function edgeAt(mx: number, my: number): number {
  const v = getView();
  let b = -1, bd = dedo ? ALVO_ARESTA_DEDO : ALVO_ARESTA_MOUSE;
  for (const e of E) {
    if (!v.eOn[e.i]) continue;
    const x1 = sx(N[e.a]!.x), y1 = sy(N[e.a]!.y), dx = sx(N[e.b]!.x) - x1, dy = sy(N[e.b]!.y) - y1;
    const t = Math.max(0, Math.min(1, ((mx - x1) * dx + (my - y1) * dy) / (dx * dx + dy * dy || 1)));
    const d = Math.hypot(mx - (x1 + t * dx), my - (y1 + t * dy));
    if (d < bd) { bd = d; b = e.i; }
  }
  return b;
}

export function initMouse(): void {
  const tip = $('tip');
  type Drag = { mode: 'pan'; x: number; y: number; tx: number; ty: number } | { mode: 'node'; i: number; x: number; y: number };
  type Pinca = { d: number; mx: number; my: number };
  let drag: Drag | null = null, moved = 0;
  /** Dedos (ou ponteiros) apertando o canvas agora, para a pinça. */
  const dedos = new Map<number, { x: number; y: number }>();
  let pinca: Pinca | null = null;
  /** Dedo sobre um nó: só vira arraste do nó depois de segurar parado (senão é pan). */
  let segurar = 0;
  let ultimoToque = { t: 0, x: 0, y: 0 };

  const cancelarSegurar = (): void => { clearTimeout(segurar); segurar = 0; };
  const comecarPan = (x: number, y: number): void => { drag = { mode: 'pan', x, y, tx: camera.tx, ty: camera.ty }; };
  /** Distância e ponto médio entre os dois primeiros dedos. */
  const medirPinca = (): Pinca => {
    const [a, b] = [...dedos.values()];
    return { d: Math.hypot(a!.x - b!.x, a!.y - b!.y) || 1, mx: (a!.x + b!.x) / 2, my: (a!.y + b!.y) / 2 };
  };
  /** Se o dedo ficar parado sobre o nó i, o pan vira arraste do nó (com uma vibração curta). */
  const agendarArrasteDoNo = (i: number): void => {
    segurar = window.setTimeout(() => {
      segurar = 0;
      if (moved > SEGURAR_PX || dedos.size !== 1 || !drag) return;
      drag = { mode: 'node', i, x: drag.x, y: drag.y };
      moved = ARRASTE_MIN + 1; dragStart(i);
      navigator.vibrate?.(VIBRAR_MS);
    }, SEGURAR_MS);
  };
  /** Segundo dedo: abandona o arraste (de nó ou da tela) e começa a pinça. */
  const comecarPinca = (): void => {
    if (drag?.mode === 'node' && moved > ARRASTE_MIN) dragEnd(drag.i);
    cancelarSegurar(); drag = null; pinca = medirPinca();
    moved = Infinity; // a pinça nunca vira clique
    hideTip();
  };
  /** Move e dá zoom conforme os dois dedos se afastam, se aproximam ou andam juntos. */
  const moverPinca = (anterior: Pinca): void => {
    const p = medirPinca();
    camera.tx += p.mx - anterior.mx; camera.ty += p.my - anterior.my;
    zoomAt(p.mx, p.my, p.d / anterior.d);
    pinca = p;
  };

  const hideTip = (): void => { tip.style.display = 'none'; };
  const showTip = (i: number, x: number, y: number): void => {
    const n = N[i]!, v = getView();
    tip.innerHTML = `<b>${esc(n.name)}</b><br><span class="mu">${esc(n.inst)} · <span class="num">${fmt(v.deg[i]!)}</span> parceiros no recorte</span>`;
    tip.style.display = 'block';
    const r = tip.getBoundingClientRect();
    tip.style.left = `${Math.min(x + 14, camera.W - r.width - 8)}px`;
    tip.style.top = `${Math.min(y + 14, camera.H - r.height - 8)}px`;
  };

  cv.addEventListener('pointerdown', (e) => {
    dedo = e.pointerType === 'touch' || e.pointerType === 'pen';
    if (e.button !== 0) return;
    stopCamera();
    cv.setPointerCapture(e.pointerId);
    dedos.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
    if (dedos.size === 2) { comecarPinca(); return; }
    if (dedos.size > 2) return;
    moved = 0;
    const h = nodeAt(e.offsetX, e.offsetY);
    // Mouse sobre um nó arrasta o nó na hora; o dedo arrasta a tela e só pega o nó se segurar.
    if (h >= 0 && !dedo) { drag = { mode: 'node', i: h, x: e.offsetX, y: e.offsetY }; return; }
    comecarPan(e.offsetX, e.offsetY);
    if (!dedo) cv.style.cursor = 'grabbing';
    if (h >= 0) agendarArrasteDoNo(h);
  });
  const soltar = (e: PointerEvent): void => {
    dedos.delete(e.pointerId);
    if (cv.hasPointerCapture(e.pointerId)) cv.releasePointerCapture(e.pointerId);
    if (pinca) {
      // Saiu da pinça: o dedo que sobrou continua arrastando a tela sem pular.
      pinca = null;
      const resto = [...dedos.values()][0];
      if (resto) comecarPan(resto.x, resto.y);
      return;
    }
    cancelarSegurar();
    if (drag?.mode === 'node' && moved > ARRASTE_MIN) dragEnd(drag.i);
    drag = null; cv.style.cursor = selection.hover >= 0 ? 'pointer' : 'grab';
  };
  cv.addEventListener('pointerup', soltar);
  cv.addEventListener('pointercancel', soltar);
  cv.addEventListener('pointermove', (e) => {
    if (dedos.has(e.pointerId)) dedos.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
    if (pinca && dedos.size >= 2) { moverPinca(pinca); return; }
    if (drag) {
      const dx = e.offsetX - drag.x, dy = e.offsetY - drag.y;
      const was = moved;
      moved = Math.max(moved, Math.abs(dx) + Math.abs(dy));
      if (drag.mode === 'pan') {
        if (moved > SEGURAR_PX) cancelarSegurar();
        camera.tx = drag.tx + dx; camera.ty = drag.ty + dy; emit('view'); return;
      }
      if (moved > ARRASTE_MIN) {
        if (was <= ARRASTE_MIN) { dragStart(drag.i); cv.style.cursor = 'grabbing'; hideTip(); }
        dragMove(drag.i, (e.offsetX - camera.tx) / camera.k, (e.offsetY - camera.ty) / camera.k);
      }
      return;
    }
    if (e.pointerType === 'touch') return; // no toque não há "passar por cima"
    const h = nodeAt(e.offsetX, e.offsetY);
    if (h !== selection.hover) { selection.hover = h; cv.style.cursor = h >= 0 ? 'pointer' : 'grab'; emit('view'); }
    if (h >= 0) showTip(h, e.offsetX, e.offsetY); else hideTip();
  });
  cv.addEventListener('pointerleave', (e) => { if (!drag && e.pointerType !== 'touch') { selection.hover = -1; hideTip(); emit('view'); } });
  cv.addEventListener('wheel', (e) => {
    e.preventDefault(); stopCamera();
    zoomAt(e.offsetX, e.offsetY, Math.exp(-e.deltaY * 0.0015));
  }, { passive: false });
  cv.addEventListener('click', (e) => {
    if (moved > (dedo ? CLIQUE_DEDO : ARRASTE_MIN)) return;
    const n = nodeAt(e.offsetX, e.offsetY); if (n >= 0) { pickNode(n); return; }
    const ed = edgeAt(e.offsetX, e.offsetY); if (ed >= 0) { pickEdge(ed); return; }
    // Toque duplo no vazio enquadra a rede (o dblclick não é confiável no celular).
    if (dedo) {
      const t = performance.now();
      const duplo = t - ultimoToque.t < TOQUE_DUPLO_MS && Math.hypot(e.offsetX - ultimoToque.x, e.offsetY - ultimoToque.y) < TOQUE_DUPLO_PX;
      if (duplo) { ultimoToque.t = 0; fitView(); return; }
      ultimoToque = { t, x: e.offsetX, y: e.offsetY };
    }
    clearSelection();
  });
  cv.addEventListener('dblclick', (e) => { if (nodeAt(e.offsetX, e.offsetY) < 0) fitView(); });
  // Segurar o dedo no canvas não abre o menu do sistema (no mouse, o botão direito continua normal).
  cv.addEventListener('contextmenu', (e) => { if (veioDoToque(e)) e.preventDefault(); });

  // Atalhos de teclado (fora de campos de texto): Esc limpa a seleção, +/− zoom, F enquadra,
  // P liga/desliga o modo peso.
  window.addEventListener('keydown', (e) => {
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
    if (e.key === 'Escape') clearSelection();
    else if (e.key === '+' || e.key === '=') zoomBy(1.4);
    else if (e.key === '-') zoomBy(1 / 1.4);
    else if (e.key === 'f' || e.key === 'F') fitView();
    else if (e.key === 'p' || e.key === 'P') setPeso(!display.peso);
  });
}
