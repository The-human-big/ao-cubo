const KEY = 'aocubo_carrinho'
const SUFIXO_REV = ':rev'

let memoria = [] // fallback se o localStorage estiver bloqueado (aba anônima, etc.)

export const ehAtacado = (item) => String(item.id).endsWith(SUFIXO_REV)

// Retorna o código comercial do item, com fallback para o ID do modelo.
// Itens de revenda usam o mesmo código do produto-base (sem o sufixo :rev).
export function codigoItem(item) {
  const codigo = item?.codigo ?? item?.sku
  if (codigo != null && String(codigo).trim() !== '') return String(codigo)
  return String(item?.id ?? '').replace(/:rev$/, '')
}

export function getCarrinho() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || []
  } catch {
    return memoria
  }
}

export function salvarCarrinho(itens) {
  memoria = itens
  try { localStorage.setItem(KEY, JSON.stringify(itens)) } catch { /* usa a memória */ }
  window.dispatchEvent(new CustomEvent('carrinho:atualizado'))
}

export function adicionar(item) {
  const c = getCarrinho()
  const ex = c.find((i) => i.id === item.id)
  if (ex) {
    ex.qtd += 1
    ex.codigo ??= item.codigo
  }
  else c.push({ ...item, qtd: 1 })
  salvarCarrinho(c)
}

export function remover(id) {
  salvarCarrinho(getCarrinho().filter((i) => i.id !== id))
}

// Tira do carrinho os itens com preço de atacado (usar ao sair da conta de revendedor)
export function removerAtacado() {
  salvarCarrinho(getCarrinho().filter((i) => !ehAtacado(i)))
}

export function mudarQtd(id, delta) {
  const c = getCarrinho()
  const it = c.find((i) => i.id === id)
  if (!it) return
  it.qtd = Math.max(1, it.qtd + delta)
  salvarCarrinho(c)
}

export function limpar() { salvarCarrinho([]) }

export function qtdTotal() {
  return getCarrinho().reduce((s, i) => s + i.qtd, 0)
}

export function resumoCarrinho() {
  let soma = 0
  let temSobConsulta = false
  for (const i of getCarrinho()) {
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

export function totalTexto() {
  const { total, temSobConsulta } = resumoCarrinho()
  if (!temSobConsulta) return fmtBRL(total)
  return total > 0 ? `${fmtBRL(total)} + itens sob consulta` : 'Sob consulta'
}

export function itensTexto() {
  return getCarrinho().map((i) => {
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
    const n = qtdTotal()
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
