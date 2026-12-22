import { supabase, urlPublica } from './supabase.js'
import { adicionar, fmtBRL, ligarContador } from './carrinho.js'
import { topoPortal } from './topo.js'
import { htmlCarregando } from './orb.js'

export async function paginaLoja() {
  document.title = 'Loja · Ao Cubo³'
  const app = document.querySelector('#app')
  app.innerHTML = `
    <main class="portal loja" id="conteudo" tabindex="-1">
      ${topoPortal('<a href="#/" class="btn small btn-ghost">← Voltar</a>')}
      <section class="p-head">
        <span class="eyebrow">LOJA</span>
        <h1>Produtos Ao Cubo³</h1>
        <p class="muted">Escolha seus modelos favoritos e finalize o pedido pelo WhatsApp.</p>
      </section>
      <div id="loja-grid" class="loja-grid" aria-busy="true">
        ${htmlCarregando('Carregando produtos…', { tamanho: 128 })}
      </div>
    </main>`
  ligarContador()

  const grid = document.querySelector('#loja-grid')

  const { data, error } = await supabase
    .from('modelos')
    .select('id,codigo,nome,descricao,preco,capa_path,disponivel')
    .eq('disponivel', true)
    .eq('somente_admin', false)
    .order('criado_em', { ascending: false })

  grid.setAttribute('aria-busy', 'false')

  if (error) {
    console.error(error)
    grid.innerHTML = '<p class="muted">Não foi possível carregar os produtos.</p>'
    return
  }

  if (!data.length) {
    grid.innerHTML = '<p class="muted">Nenhum produto disponível ainda.</p>'
    return
  }

  grid.innerHTML = ''

  for (const m of data) {
    const card = document.createElement('article')
    card.className = 'produto-card'

    const link = document.createElement('a')
    link.href = `#/modelo/${m.id}`
    link.className = 'produto-img'
    if (m.capa_path) {
      const img = document.createElement('img')
      img.src = urlPublica(m.capa_path)
      img.alt = m.nome
      img.loading = 'lazy'
      img.decoding = 'async'
      img.width = 800
      img.height = 600
      link.append(img)
    } else {
      const v = document.createElement('div')
      v.className = 'gvazio'
      v.textContent = '3D'
      link.append(v)
    }

    const info = document.createElement('div')
    info.className = 'produto-info'

    const nome = document.createElement('h3')
    nome.textContent = m.nome

    const preco = document.createElement('strong')
    preco.className = 'produto-preco'
    preco.textContent = fmtBRL(m.preco)

    const btn = document.createElement('button')
    btn.className = 'btn small'
    btn.textContent = 'Adicionar ao carrinho'
    btn.onclick = () => {
      adicionar({
        id: m.id,
        codigo: m.codigo ?? m.sku ?? String(m.id),
        nome: m.nome,
        preco: m.preco,
        capa: urlPublica(m.capa_path),
      })
      btn.textContent = '✓ Adicionado'
      setTimeout(() => (btn.textContent = 'Adicionar ao carrinho'), 1500)
    }

    info.append(nome, preco, btn)
    card.append(link, info)
    grid.append(card)
  }
}
