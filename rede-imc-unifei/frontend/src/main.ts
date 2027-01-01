// Ponto de entrada: lê o grafo.json (com loading/erro) e inicializa os módulos.
//
//   core/       leitura do grafo.json (dados), modelo, estado + eventos (state), recorte filtrado (selectors)
//   graph/      canvas: render/ (cena, arestas, nós, rótulos), interaction/ (câmera, mouse, seleção), física
//   ui/         sidebar/ (filtros e controles), details/ (painel direito), HUD, controles da câmera e
//               celular/ (barra do topo, gaveta de filtros e painel inferior no celular)
//   styles/     CSS por responsabilidade (carregado pelo index.html)
import { carregarGrafo } from './core/dados';
import { CAMADA, initModel } from './core/model';
import { initState } from './core/state';
import { fitView } from './graph/interaction/camera';
import { initMouse } from './graph/interaction/mouse';
import { initPhysics } from './graph/physics';
import { initRender, resize } from './graph/render/scene';
import { initCameraControls } from './ui/cameraControls';
import { initDetails } from './ui/details';
import { initHUD } from './ui/hud';
import { iniciarCelular } from './ui/celular';
import { initPesoToggle } from './ui/pesoToggle';
import { initSidebar } from './ui/sidebar';

const boot = document.createElement('div');
boot.className = 'boot';
document.body.appendChild(boot);

function setBoot(html: string, retry = false): void {
  boot.innerHTML = `<div class="boot-box">${html}${retry ? '<p><button id="retry">Tentar novamente</button></p>' : ''}</div>`;
  if (retry) document.getElementById('retry')?.addEventListener('click', () => void start());
}

async function start(): Promise<void> {
  setBoot('<b>Carregando a rede de colaboração…</b><p class="mu">Preparando a visualização.</p>');
  try {
    initModel(await carregarGrafo());
  } catch (e) {
    setBoot(`<b>Não foi possível carregar o grafo.</b><p class="mu">${e instanceof Error ? e.message : 'Erro inesperado.'}</p>`, true);
    return;
  }
  preencherCamada();
  initState();
  initRender();
  initSidebar();
  initHUD();
  initCameraControls();
  initPesoToggle();
  initDetails();
  initMouse();
  iniciarCelular();
  boot.remove();
  resize();
  fitView(0);
  initPhysics();
}
/** Escreve a sigla do instituto central (vinda do grafo.json) nos textos fixos do index.html marcados com data-camada. */
function preencherCamada(): void {
  document.querySelectorAll<HTMLElement>('[data-camada]').forEach((el) => { el.textContent = CAMADA; });
}

void start();
