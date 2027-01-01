// Perguntas sobre a tela. A regra de tela do celular (largura, celular deitado) mora só no
// styles/celular.css: aqui o código apenas pergunta ao CSS se o layout de celular está ativo
// e qual a altura do painel em meia tela.
import { $ } from '../../core/dom';

/** Fração da tela do painel em meia altura, caso o CSS não informe (mesmo valor do celular.css). */
const METADE_PADRAO = 0.46;

/** Indica se o layout de celular está ativo (a barra do topo só aparece nele). */
export const modoCelular = (): boolean => getComputedStyle($('mbar')).display !== 'none';

/** Altura visível da tela em px (descontando o teclado virtual, quando aberto). */
export const alturaTela = (): number => window.visualViewport?.height ?? window.innerHeight;

/** Fração da altura da tela ocupada pelo painel em meia altura (--painel-metade no celular.css). */
export function fracaoMetade(): number {
  const v = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--painel-metade'));
  return v > 0 ? v : METADE_PADRAO;
}
