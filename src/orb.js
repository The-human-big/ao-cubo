// Orb de carregamento — versão vanilla de:
// <Orb state="using" variant="scroll" speed={1.7} density={1.35} dotSize={1.05} tilt={63}
//      size={366} shape={cube} render={squares} className="text-[#300acb]" />
// A cor fica no CSS (--orb), num tom mais claro que #300acb para contrastar com o fundo escuro.
import { mountOrb } from '@yogesharc/thinking-orbs/vanilla'
import { cube } from '@yogesharc/thinking-orbs/shapes'
import { squares } from '@yogesharc/thinking-orbs/renders'
import { esc } from './util.js'

const ORB = {
  state: 'using',
  variant: 'scroll',
  speed: 1.7,
  density: 1.35,
  dotSize: 1.05,
  tilt: 63,
  shape: cube,
  render: squares,
}

const TAMANHO_MIN = 24
const TAMANHO_MAX = 366

const instancias = new Map() // svg -> instância devolvida por mountOrb

/** SVG vazio do orb; o tamanho é o máximo em px (o CSS limita à largura disponível). */
export function htmlOrb(tamanho = 96, { classe = '' } = {}) {
  const n = Math.min(TAMANHO_MAX, Math.max(TAMANHO_MIN, Math.round(Number(tamanho)) || 96))
  const cls = classe ? `orb ${classe}` : 'orb'
  return `<svg class="${cls}" data-orb-tamanho="${n}" width="${n}" height="${n}" viewBox="0 0 ${n} ${n}" fill="currentColor" style="--orb-tamanho:${n}px" aria-hidden="true" focusable="false"></svg>`
}

/** Bloco de carregamento com orb + texto (região viva para leitores de tela). */
export function htmlCarregando(texto = 'Carregando…', { tamanho = 112, classe = '' } = {}) {
  const cls = classe ? `orb-loader ${classe}` : 'orb-loader'
  return `<div class="${cls}" role="status" aria-live="polite">${htmlOrb(tamanho)}<p class="orb-loader-txt">${esc(texto)}</p></div>`
}

function montarSvg(svg) {
  if (svg.dataset.orbMontado) return
  svg.dataset.orbMontado = '1'

  // Monta no tamanho real em que o CSS vai exibi-lo (mira melhor os pontos em cada tela).
  const base = Number(svg.dataset.orbTamanho) || 96
  const larguraCss = svg.getBoundingClientRect().width
  const size = Math.round(Math.min(TAMANHO_MAX, Math.max(TAMANHO_MIN, larguraCss || base)))

  try {
    instancias.set(svg, mountOrb(svg, { ...ORB, size }))
  } catch (erro) {
    delete svg.dataset.orbMontado
    console.error('Não foi possível montar o orb de carregamento:', erro)
  }
}

// Monta orbs novos e desmonta os que saíram da página (o pacote mantém um IntersectionObserver
// e um requestAnimationFrame ativos até destroy()).
function varrer() {
  for (const [svg, instancia] of instancias) {
    if (svg.isConnected) continue
    instancia.destroy()
    delete svg.dataset.orbMontado
    instancias.delete(svg)
  }
  document.querySelectorAll('svg[data-orb-tamanho]:not([data-orb-montado])').forEach(montarSvg)
}

if (typeof document !== 'undefined' && typeof MutationObserver !== 'undefined') {
  const iniciar = () => {
    varrer()
    new MutationObserver(varrer).observe(document.documentElement, { childList: true, subtree: true })
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar, { once: true })
  else iniciar()
}
