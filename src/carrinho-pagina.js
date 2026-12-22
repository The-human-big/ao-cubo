import { CONTATO } from './config.js'
import { supabase } from './supabase.js'
import { topoPortal } from './topo.js'
import {
  getCarrinho, remover, mudarQtd, limpar, fmtBRL, itensTexto,
  totalTexto, ligarContador, ehAtacado, codigoItem,
} from './carrinho.js'

export function paginaCarrinho() {
  document.title = 'Carrinho · Ao Cubo³'
  const app = document.querySelector('#app')
  const topo = topoPortal('<a href="#/loja" class="btn small btn-ghost">← Loja</a>')

  if (!getCarrinho().length) {
    app.innerHTML = `
      <main class="portal narrow" id="conteudo" tabindex="-1">
        ${topo}
        <div class="carrinho-vazio">
          <span class="eyebrow">SEU PEDIDO</span>
          <h1>Carrinho vazio</h1>
          <p class="muted">Você ainda não adicionou nenhum produto. Explore a loja e escolha seus modelos favoritos.</p>
          <a class="btn" href="#/loja">Ver produtos</a>
        </div>
      </main>`
    ligarContador()
    return
  }

  app.innerHTML = `
    <main class="portal" id="conteudo" tabindex="-1">
      ${topo}
      <section class="p-head">
        <span class="eyebrow">SEU PEDIDO</span>
        <h1>Carrinho</h1>
      </section>
      <div id="carrinho-lista" class="carrinho-lista"></div>
      <div class="carrinho-resumo">
        <div>
          <span class="muted">Total</span>
          <strong id="carrinho-total"></strong>
        </div>
        <button id="finalizar" class="btn zap">Finalizar no WhatsApp</button>
      </div>
    </main>`
  ligarContador()

  const lista = document.querySelector('#carrinho-lista')

  const finalizar = document.querySelector('#finalizar')

  // Recalculado a cada mudança: o carrinho pode deixar de ser misto
  function estadoAtacado() {
    const itens = getCarrinho()
    const qtdAtacado = itens.filter(ehAtacado).length
    return {
      temAtacado: qtdAtacado > 0,
      carrinhoMisto: qtdAtacado > 0 && qtdAtacado !== itens.length,
    }
  }

  function atualizarFinalizar() {
    const { temAtacado, carrinhoMisto } = estadoAtacado()
    finalizar.textContent = temAtacado ? 'Registrar pedido e abrir WhatsApp' : 'Finalizar no WhatsApp'
    finalizar.disabled = carrinhoMisto
    document.querySelector('.b2b-cart-note')?.remove()
    if (!temAtacado) return
    const aviso = document.createElement('p')
    aviso.className = 'muted b2b-cart-note'
    aviso.textContent = carrinhoMisto
      ? 'Seu carrinho mistura produtos de varejo e atacado. Remova uma das modalidades para continuar.'
      : 'Pedido de revenda: a solicitação será registrada no seu histórico e enviada pelo WhatsApp.'
    document.querySelector('.carrinho-resumo').append(aviso)
  }

  function render() {
    const c = getCarrinho()
    if (!c.length) return paginaCarrinho()

    lista.innerHTML = ''
    for (const i of c) {
      const row = document.createElement('div')
      row.className = 'carrinho-item'

      const thumb = document.createElement('div')
      thumb.className = 'thumb'
      if (i.capa) {
        const img = document.createElement('img')
        img.src = i.capa
        img.alt = ''
        img.width = 72
        img.height = 54
        img.decoding = 'async'
        thumb.append(img)
      }

      const nome = document.createElement('strong')
      nome.textContent = ehAtacado(i) ? `${i.nome} (atacado)` : i.nome

      const cod = codigoItem(i)
      nome.textContent = ehAtacado(i)
  ?   `${i.nome} (atacado) · #${cod}`
  :   `${i.nome} · #${cod}`

      const preco = document.createElement('span')
      preco.className = 'muted'
      preco.textContent = fmtBRL(i.preco)

      const qtd = document.createElement('div')
      qtd.className = 'carrinho-qtd'
      const menos = document.createElement('button')
      menos.type = 'button'
      menos.textContent = '−'
      menos.setAttribute('aria-label', `Diminuir quantidade de ${i.nome}`)
      menos.onclick = () => { mudarQtd(i.id, -1); render() }
      const num = document.createElement('span')
      num.textContent = i.qtd
      num.setAttribute('aria-label', `Quantidade: ${i.qtd}`)
      const mais = document.createElement('button')
      mais.type = 'button'
      mais.textContent = '+'
      mais.setAttribute('aria-label', `Aumentar quantidade de ${i.nome}`)
      mais.onclick = () => { mudarQtd(i.id, 1); render() }
      qtd.append(menos, num, mais)

      const del = document.createElement('button')
      del.type = 'button'
      del.className = 'btn small btn-ghost'
      del.textContent = 'Remover'
      del.setAttribute('aria-label', `Remover ${i.nome} do carrinho`)
      del.onclick = () => { remover(i.id); render() }

      row.append(thumb, nome, preco, qtd, del)
      lista.append(row)
    }

    document.querySelector('#carrinho-total').textContent = totalTexto()
    atualizarFinalizar()
  }

  render()

 finalizar.onclick = async () => {
  const itens = getCarrinho()
  const { temAtacado, carrinhoMisto } = estadoAtacado()
  const msg =
    `Olá! Vim pela ${temAtacado ? 'área do revendedor' : 'loja'} da Ao Cubo³ e quero fazer um pedido:\n\n` +
    `${itensTexto()}\n\nTotal: ${totalTexto()}\n\n` +
    `Aguardo instruções de pagamento e envio.`

  if (!temAtacado) {
    window.open(
      `https://wa.me/${CONTATO.whatsapp}?text=${encodeURIComponent(msg)}`,
      '_blank',
      'noopener,noreferrer'
    )
    return
  }

  if (carrinhoMisto) return
  // Com 'noopener' o window.open devolve null; por isso o opener é cortado à mão
  const janela = window.open('', '_blank')
  if (janela) janela.opener = null
  finalizar.disabled = true
  const textoOriginal = finalizar.textContent
  finalizar.textContent = 'Registrando pedido…'

  try {
    const { data: { user }, error: erroUser } = await supabase.auth.getUser()
    if (erroUser || !user) throw new Error('Sua sessão de revendedor não está ativa. Entre novamente.')

    const { data: rev, error: erroRev } = await supabase.rpc('revendedor_atual').maybeSingle()
    if (erroRev || !rev) throw new Error('Não foi possível validar seu cadastro de revendedor. Entre novamente.')

    const { data: pedido, error } = await supabase.from('pedidos_revendedores').insert({
      usuario_id: user.id,
      revendedor_id: rev.id,
      revendedor_nome: rev.nome,
      itens: itens.map((i) => ({
        produto_id: String(i.id).replace(/:rev$/, ''),
        codigo: codigoItem(i),
        nome: i.nome,
        qtd: Number(i.qtd),
        preco_unitario: i.preco == null ? null : Number(i.preco),
        subtotal: i.preco == null ? null : Number(i.preco) * Number(i.qtd),
      })),
      total: itens.some((i) => i.preco == null)
        ? null
        : itens.reduce((s, i) => s + Number(i.preco) * Number(i.qtd), 0),
      status: 'recebido',
    }).select('id').single()

    if (error) throw error

    limpar()
    const msgFinal = `${msg}\nNúmero da solicitação: ${pedido.id}`
    const url = `https://wa.me/${CONTATO.whatsapp}?text=${encodeURIComponent(msgFinal)}`
    if (janela) {
      janela.location.href = url
      paginaCarrinho() // esta aba continua aberta: mostra o carrinho já vazio
    } else window.location.href = url
  } catch (err) {
    console.error(err)
    if (janela && !janela.closed) janela.close()
    alert(err.message || 'Não foi possível registrar o pedido.')
    finalizar.disabled = false
    finalizar.textContent = textoOriginal
  }
}
}
