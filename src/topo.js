import { ICONES } from './icones.js'
import { qtdTotal } from './carrinho.js'

export function botaoCarrinho() {
  const n = qtdTotal()
  return `<a href="#/carrinho" class="cart-button" aria-label="Carrinho${n ? ` (${n} ${n === 1 ? 'item' : 'itens'})` : ''}">${ICONES.carrinho}<span id="cart-count" class="cart-count ${n === 0 ? 'vazio' : ''}" aria-hidden="true">${n}</span></a>`
}

// Cabeçalho padrão das páginas internas (logo + carrinho + ação extra)
export function topoPortal(extra = '') {
  return `
    <header class="portal-top">
      <a href="/" class="logo-link" aria-label="Ao Cubo³ — ir para o início"><img class="logo-img" src="/logo-horizontal.png" alt="" width="980" height="229"></a>
      <div class="portal-top-right">
        <a href="#/revendedor" class="reseller-link" aria-label="Acessar área do revendedor">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 21a8 8 0 0 0-16 0"/><circle cx="12" cy="8" r="4"/></svg>
          <span>Revendedor</span>
        </a>
        ${botaoCarrinho()}${extra}
      </div>
    </header>`
}
