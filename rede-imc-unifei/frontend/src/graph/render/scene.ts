// Atualização da cena (canvas 2D): tamanho, tema, laço de desenho e exportação em PDF.
// A ordem de cada quadro é arestas → nós → rótulos, todos sobre o mesmo recorte e o mesmo destaque.
import { $ } from '../../core/dom';
import { camera, on } from '../../core/state';
import { getView } from '../../core/selectors';
import { drawEdges } from './edges';
import { computeFocus } from './frame';
import type { Theme } from './frame';
import { drawLabels } from './labels';
import { drawNodes, nodeRadius } from './nodes';

export const cv = $<HTMLCanvasElement>('cv');
const ctx = cv.getContext('2d')!;

// Cores do tema lidas das variáveis CSS (tema claro).
let theme: Theme = { tx: '#1d2330', bg: '#ffffff' };
function readTheme(): void {
  const cs = getComputedStyle(document.documentElement);
  theme = { tx: cs.getPropertyValue('--lab').trim() || '#1d2330', bg: cs.getPropertyValue('--cv').trim() || '#ffffff' };
}

function draw(): void {
  const view = getView(), W = camera.W, H = camera.H;
  ctx.setTransform(camera.dpr, 0, 0, camera.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
  const frame = { ctx, W, H, view, focus: computeFocus(view), theme, r: nodeRadius() };
  drawEdges(frame);
  drawNodes(frame);
  drawLabels(frame);
}

let pending = 0;
function requestDraw(): void {
  if (!pending) pending = requestAnimationFrame(() => { pending = 0; draw(); });
}

export function resize(): void {
  const r = cv.parentElement!.getBoundingClientRect();
  camera.W = r.width; camera.H = r.height; camera.dpr = window.devicePixelRatio || 1;
  cv.width = Math.round(camera.W * camera.dpr); cv.height = Math.round(camera.H * camera.dpr); draw();
}

/** Monta um PDF de uma página contendo a imagem JPEG (sem bibliotecas externas). */
function montarPDF(jpeg: Uint8Array, imgW: number, imgH: number, pagW: number, pagH: number): Blob {
  const enc = new TextEncoder();
  const partes: Uint8Array[] = [];
  const offsets: number[] = [];
  let tam = 0;
  const add = (p: string | Uint8Array): void => {
    const b = typeof p === 'string' ? enc.encode(p) : p;
    partes.push(b); tam += b.length;
  };
  const obj = (dic: string, dados?: string | Uint8Array): void => {
    offsets.push(tam);
    add(`${offsets.length} 0 obj\n${dic}\n`);
    if (dados !== undefined) { add('stream\n'); add(dados); add('\nendstream\n'); }
    add('endobj\n');
  };
  const desenho = `q ${pagW} 0 0 ${pagH} 0 0 cm /Im Do Q`;

  add('%PDF-1.4\n');
  obj('<< /Type /Catalog /Pages 2 0 R >>');
  obj('<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  obj(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pagW} ${pagH}] /Resources << /XObject << /Im 4 0 R >> >> /Contents 5 0 R >>`);
  obj(`<< /Type /XObject /Subtype /Image /Width ${imgW} /Height ${imgH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>`, jpeg);
  obj(`<< /Length ${desenho.length} >>`, desenho);

  const xref = tam;
  add(`xref\n0 ${offsets.length + 1}\n0000000000 65535 f \n`);
  offsets.forEach((o) => add(`${String(o).padStart(10, '0')} 00000 n \n`));
  add(`trailer\n<< /Size ${offsets.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(partes as BlobPart[], { type: 'application/pdf' });
}

/** Exporta o grafo como PDF com fundo branco (o canvas em si é transparente). */
export function exportPDF(name = 'grafo_rede.pdf'): void {
  const out = document.createElement('canvas');
  out.width = cv.width; out.height = cv.height;
  const o = out.getContext('2d')!;
  o.fillStyle = '#ffffff'; o.fillRect(0, 0, out.width, out.height); o.drawImage(cv, 0, 0);
  out.toBlob(async (img) => {
    if (!img) return;
    const jpeg = new Uint8Array(await img.arrayBuffer());
    // 1 px de tela = 0,75 pt no PDF
    const pdf = montarPDF(jpeg, out.width, out.height, camera.W * 0.75, camera.H * 0.75);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(pdf); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }, 'image/jpeg', 0.95);
}

export function initRender(): void {
  readTheme();
  on('filters', requestDraw); on('selection', requestDraw); on('view', requestDraw); on('peso', requestDraw);
  window.addEventListener('resize', resize);
  // No celular a área do canvas muda sem 'resize' da janela (barra do navegador, rotação): observa o próprio contêiner.
  if (typeof ResizeObserver !== 'undefined') {
    let w = 0, h = 0;
    new ResizeObserver(([en]) => {
      const r = en?.contentRect;
      if (!r || (Math.round(r.width) === w && Math.round(r.height) === h)) return;
      w = Math.round(r.width); h = Math.round(r.height); resize();
    }).observe(cv.parentElement!);
  }
}
