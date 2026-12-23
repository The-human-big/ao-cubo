// Varejo e atacado ficam em carrinhos separados
const KEY = 'aocubo_carrinho'
const KEY_REV = 'aocubo_carrinho_rev'
const SUFIXO_REV = ':rev'

const chave = (atacado) => (atacado ? KEY_REV : KEY)
const memoria = {} // fallback se o localStorage estiver bloqueado (aba anônima, etc.)

export const ehAtacado = (item) => String(item.id).endsWith(SUFIXO_REV)

// Retorna o código comercial do item, com fallback para o ID do modelo.
// Itens de revenda usam o mesmo código do produto-base (sem o sufixo :rev).
export function codigoItem(item) {
  const codigo = item?.codigo ?? item?.sku
  if (codigo != null && String(codigo).trim() !== '') return String(codigo)
  return String(item?.id ?? '').replace(/:rev$/, '')
}

export function getCarrinho(atacado = false) {
  try {
    return JSON.parse(localStorage.getItem(chave(atacado))) || []
  } catch {
    return memoria[chave(atacado)] || []
  }
}

export function salvarCarrinho(itens, atacado = false) {
  memoria[chave(atacado)] = itens
  try { localStorage.setItem(chave(atacado), JSON.stringify(itens)) } catch { /* usa a memória */ }
  window.dispatchEvent(new CustomEvent('carrinho:atualizado'))
}

// Quem já tinha itens de atacado no carrinho antigo não os perde
function migrarCarrinhoAntigo() {
  const antigo = getCarrinho()
  const rev = antigo.filter(ehAtacado)
  if (!rev.length) return
  salvarCarrinho([...getCarrinho(true), ...rev], true)
  salvarCarrinho(antigo.filter((i) => !ehAtacado(i)))
}
migrarCarrinhoAntigo()

export function adicionar(item) {
  const atacado = ehAtacado(item)
  const c = getCarrinho(atacado)
  const ex = c.find((i) => i.id === item.id)
  if (ex) {
    ex.qtd += 1
    ex.codigo ??= item.codigo
  }
  else c.push({ ...item, qtd: 1 })
  salvarCarrinho(c, atacado)
}

export function remover(id) {
  const atacado = ehAtacado({ id })
  salvarCarrinho(getCarrinho(atacado).filter((i) => i.id !== id), atacado)
}

// Esvazia o carrinho de atacado (usar ao sair da conta de revendedor)
export function removerAtacado() {
  salvarCarrinho([], true)
}

export function mudarQtd(id, delta) {
  const atacado = ehAtacado({ id })
  const c = getCarrinho(atacado)
  const it = c.find((i) => i.id === id)
  if (!it) return
  it.qtd = Math.max(1, it.qtd + delta)
  salvarCarrinho(c, atacado)
}

export function limpar(atacado = false) { salvarCarrinho([], atacado) }

export function qtdTotal(atacado = false) {
  return getCarrinho(atacado).reduce((s, i) => s + i.qtd, 0)
}

export function resumoCarrinho(atacado = false) {
  let soma = 0
  let temSobConsulta = false
  for (const i of getCarrinho(atacado)) {
    if (i.preco == null) temSobConsulta = true
    else soma += i.preco * i.qtd
  }
  return { total: soma, temSobConsulta }
}

export function fmtBRL(v) {
  return v == null
    ? 'Sob consulta'
    : v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

export function totalTexto(atacado = false) {
  const { total, temSobConsulta } = resumoCarrinho(atacado)
  if (!temSobConsulta) return fmtBRL(total)
  return total > 0 ? `${fmtBRL(total)} + itens sob consulta` : 'Sob consulta'
}

export function itensTexto(atacado = false) {
  return getCarrinho(atacado).map((i) => {
    const preco = i.preco != null ? fmtBRL(i.preco) : 'Sob consulta'
    const tag = ehAtacado(i) ? ' [ATACADO]' : ''
    return `• ${i.nome}${tag} (x${i.qtd}) — ${preco}`
  }).join('\n')
}

let ouvinte = null

// Mantém o número do carrinho atualizado (inclusive entre abas)
export function ligarContador(selector = '#cart-count') {
  const atualizar = () => {
    const el = document.querySelector(selector)
    if (!el) return
    const n = qtdTotal(el.dataset.atacado === '1')
    el.textContent = n
    el.classList.toggle('vazio', n === 0)
  }
  if (ouvinte) {
    window.removeEventListener('carrinho:atualizado', ouvinte)
    window.removeEventListener('storage', ouvinte)
  }
  ouvinte = atualizar
  window.addEventListener('carrinho:atualizado', atualizar)
  window.addEventListener('storage', atualizar)
  atualizar()
}
