import { ICONES } from './icones.js'
import { qtdTotal } from './carrinho.js'

export function botaoCarrinho(atacado = false) {
  const n = qtdTotal(atacado)
  const href = atacado ? '#/revendedor/carrinho' : '#/carrinho'
  const nome = atacado ? 'Carrinho de atacado' : 'Carrinho'
  return `<a href="${href}" class="cart-button" aria-label="${nome}${n ? ` (${n} ${n === 1 ? 'item' : 'itens'})` : ''}">${ICONES.carrinho}<span id="cart-count" data-atacado="${atacado ? 1 : 0}" class="cart-count ${n === 0 ? 'vazio' : ''}" aria-hidden="true">${n}</span></a>`
}

// Cabeçalho padrão das páginas internas (logo + carrinho + ação extra)
export function topoPortal(extra = '', { atacado = false } = {}) {
  return `
    <header class="portal-top">
      <a href="/" class="logo-link" aria-label="Ao Cubo³ — ir para o início"><img class="logo-img" src="/logo-horizontal.png" alt="" width="980" height="229"></a>
      <div class="portal-top-right">
        <a href="#/revendedor" class="reseller-link" aria-label="Acessar área do revendedor">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 21a8 8 0 0 0-16 0"/><circle cx="12" cy="8" r="4"/></svg>
          <span>Revendedor</span>
        </a>
        ${botaoCarrinho(atacado)}${extra}
      </div>
    </header>`
}
