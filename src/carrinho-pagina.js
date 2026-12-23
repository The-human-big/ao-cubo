import { CONTATO } from './config.js'
import { supabase } from './supabase.js'
import { topoPortal } from './topo.js'
import {
  getCarrinho, remover, mudarQtd, limpar, fmtBRL, itensTexto,
  totalTexto, ligarContador, codigoItem,
} from './carrinho.js'

export function paginaCarrinho(atacado = false) {
  const titulo = atacado ? 'Carrinho de atacado' : 'Carrinho'
  const voltar = atacado ? '#/revendedor' : '#/loja'
  document.title = `${titulo} · Ao Cubo³`
  const app = document.querySelector('#app')
  const topo = topoPortal(
    `<a href="${voltar}" class="btn small btn-ghost">← ${atacado ? 'Catálogo' : 'Loja'}</a>`,
    { atacado },
  )

  if (!getCarrinho(atacado).length) {
    app.innerHTML = `
      <main class="portal narrow" id="conteudo" tabindex="-1">
        ${topo}
        <div class="carrinho-vazio">
          <span class="eyebrow">SEU PEDIDO</span>
          <h1>${titulo} vazio</h1>
          <p class="muted">Você ainda não adicionou nenhum produto. Explore a loja e escolha seus modelos favoritos.</p>
          <a class="btn" href="${voltar}">Ver produtos</a>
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
        <h1>${titulo}</h1>
      </section>
      <div id="carrinho-lista" class="carrinho-lista"></div>
      <section class="checkout-extra">
        <h2>Entrega e pagamento</h2>
        <div class="form-grid">
          <label class="campo">Tipo de entrega
            <select id="pedido-entrega">
              <option value="retirada">Retirada / combinar</option>
              <option value="entrega">Entrega</option>
            </select>
          </label>
          <label class="campo" id="campo-endereco" hidden>Endereço para entrega
            <input id="pedido-endereco" type="text" placeholder="Rua, número, bairro e referência">
          </label>
          <label class="campo">Forma de pagamento
            <select id="pedido-pagamento">
              <option value="pix">PIX</option>
              <option value="dinheiro">Dinheiro</option>
            </select>
          </label>
          <label class="campo" id="campo-troco" hidden>Troco para quanto?
            <input id="pedido-troco" type="number" min="0" step="0.01" placeholder="Ex.: 100,00">
          </label>
        </div>
        <p class="muted" id="pedido-checkout-ajuda">Selecione entrega e forma de pagamento para continuar.</p>
      </section>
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
  const resumoCarrinhoLocal = () => getCarrinho(atacado).reduce((s, i) => s + (Number(i.preco) || 0) * i.qtd, 0)

  function render() {
    const c = getCarrinho(atacado)
    if (!c.length) return paginaCarrinho(atacado)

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
      const cod = codigoItem(i)
      nome.textContent = `${i.nome} · #${cod}`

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

    document.querySelector('#carrinho-total').textContent = totalTexto(atacado)
  }

  render()

  const entrega = document.querySelector('#pedido-entrega')
  const endereco = document.querySelector('#pedido-endereco')
  const campoEndereco = document.querySelector('#campo-endereco')
  const pagamento = document.querySelector('#pedido-pagamento')
  const troco = document.querySelector('#pedido-troco')
  const campoTroco = document.querySelector('#campo-troco')
  entrega.onchange = () => { campoEndereco.hidden = entrega.value !== 'entrega' }
  pagamento.onchange = () => { campoTroco.hidden = pagamento.value !== 'dinheiro' }
  const finalizar = document.querySelector('#finalizar')
  if (atacado) {
    finalizar.textContent = 'Registrar pedido e abrir WhatsApp'
    const aviso = document.createElement('p')
    aviso.className = 'muted b2b-cart-note'
    aviso.textContent = 'Pedido de revenda: a solicitação será registrada no seu histórico e enviada pelo WhatsApp.'
    document.querySelector('.carrinho-resumo').append(aviso)
  }

 finalizar.onclick = async () => {
  const itens = getCarrinho(atacado)
  let revAtual = null
  if (atacado) {
    const { data: { user }, error: erroUser } = await supabase.auth.getUser()
    if (erroUser || !user) { alert('Sua sessão de revendedor não está ativa. Entre novamente.'); return }
    const { data: rev, error: erroRev } = await supabase.rpc('revendedor_atual').maybeSingle()
    if (erroRev || !rev) { alert('Não foi possível validar seu cadastro de revendedor.'); return }
    revAtual = rev
    const repasse = rev.modalidade_pagamento === 'repasse'
    document.querySelector('#pedido-pagamento').closest('.campo').hidden = repasse
    document.querySelector('#campo-troco').hidden = true
    document.querySelector('#pedido-checkout-ajuda').textContent = repasse
      ? 'Modalidade repasse: o pagamento será controlado posteriormente pela Ao Cubo³.'
      : 'Compra adiantada: selecione PIX ou dinheiro.'
  }
  const tipoEntrega = entrega.value
  const enderecoTexto = endereco.value.trim()
  const formaPagamento = atacado && revAtual?.modalidade_pagamento === 'repasse' ? null : pagamento.value
  const trocoValor = formaPagamento === 'dinheiro' ? troco.value.trim() : ''
  if (tipoEntrega === 'entrega' && !enderecoTexto) {
    alert('Informe o endereço para entrega.')
    endereco.focus()
    return
  }
  if (formaPagamento === 'dinheiro' && trocoValor &&
      Number(trocoValor.replace(',', '.')) < Number(resumoCarrinhoLocal())) {
    alert('O valor informado para troco precisa ser maior ou igual ao total.')
    troco.focus()
    return
  }
  const msg =
    `Olá! Vim pela ${atacado ? 'área do revendedor' : 'loja'} da Ao Cubo³ e quero fazer um pedido:\n\n` +
    `${itensTexto(atacado)}\n\nTotal: ${totalTexto(atacado)}\n` +
    `Entrega: ${tipoEntrega === 'entrega' ? 'Entrega' : 'Retirada / combinar'}\n${tipoEntrega === 'entrega' ? `Endereço: ${enderecoTexto}\n` : ''}` +
    `${formaPagamento ? `Pagamento: ${formaPagamento.toUpperCase()}\n${formaPagamento === 'dinheiro' && trocoValor ? `Troco para: R$ ${trocoValor}\n` : ''}` : 'Pagamento: repasse (a pagar posteriormente)\n'}\n` +
    `Aguardo confirmação do pedido.`

  if (!atacado) {
    window.open(
      `https://wa.me/${CONTATO.whatsapp}?text=${encodeURIComponent(msg)}`,
      '_blank',
      'noopener,noreferrer'
    )
    return
  }

  // Com 'noopener' o window.open devolve null; por isso o opener é cortado à mão
  const janela = window.open('', '_blank')
  if (janela) janela.opener = null
  finalizar.disabled = true
  const textoOriginal = finalizar.textContent
  finalizar.textContent = 'Registrando pedido…'

  try {
    const user = (await supabase.auth.getUser()).data.user
    const rev = revAtual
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
      modalidade_pagamento: rev.modalidade_pagamento || 'compra_adiantada',
      forma_pagamento: (rev.modalidade_pagamento || 'compra_adiantada') === 'compra_adiantada' ? formaPagamento : null,
      tipo_entrega: tipoEntrega,
      endereco_entrega: tipoEntrega === 'entrega' ? enderecoTexto : null,
      troco_para: formaPagamento === 'dinheiro' && trocoValor ? Number(trocoValor.replace(',', '.')) : null,
      pagamento_status: (rev.modalidade_pagamento || 'compra_adiantada') === 'repasse' ? 'pendente' : 'aguardando',
    }).select('id').single()

    if (error) throw error

    limpar(true)
    const msgFinal = `${msg}\nNúmero da solicitação: ${pedido.id}`
    const url = `https://wa.me/${CONTATO.whatsapp}?text=${encodeURIComponent(msgFinal)}`
    if (janela) {
      janela.location.href = url
      paginaCarrinho(true) // esta aba continua aberta: mostra o carrinho já vazio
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
