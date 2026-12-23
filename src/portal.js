import { supabase, BUCKET, urlPublica } from './supabase.js'
import { createViewer } from './viewer.js'
import { CONTATO } from './config.js'
import { paginaLoja } from './loja.js'
import { paginaCarrinho } from './carrinho-pagina.js'
import { adicionar, ligarContador, fmtBRL } from './carrinho.js'
import { paginaRevendedor, paginaRevendedorCadastro, paginaRedefinirSenha } from './revendedor.js'
import { htmlSecaoRevendedores, initSecaoRevendedores } from './revendedor-admin.js'
import { topoPortal } from './topo.js'
import { htmlCatalogoAdmin, initCatalogoAdmin } from './admin-catalogo.js'
import { htmlOrb, htmlCarregando } from './orb.js'
import {
  htmlCampo, ligarMostrarSenha, aplicarErros, aplicarErroCampo,
  focarPrimeiroInvalido, validarNoBlur, bloquearBotao,
} from './form.js'
import { validarLogin, mapearErroAuth, esc } from './util.js'

const FORMATOS = ['stl', 'obj', '3mf', 'glb']
const WHATSAPP = CONTATO.whatsapp
const CACHE = '31536000'
const LOGO = '/logo-horizontal.png'
const LOGO_MARCA = '/logo-simbolo.png'
const logoHtml = `<a href="/" class="logo-link" aria-label="Ao Cubo³ — ir para o início"><img class="logo-img" src="${LOGO}" alt="" width="980" height="229"></a>`

const app = () => document.querySelector('#app')
const linkDe = (id) => `${location.origin}${location.pathname}#/modelo/${id}`
let ativo = false

// "12,50" ou "12.5" → número; "" → null; inválido → NaN
function paraNumero(v) {
  const s = String(v ?? '').trim().replace(',', '.')
  if (s === '') return null
  const n = Number(s)
  return Number.isFinite(n) && n >= 0 ? n : NaN
}

/* ---------- Auxiliares de imagem ---------- */
async function paraWebp(arquivo, larguraMax = 800, qualidade = 0.8) {
  const bmp = await createImageBitmap(arquivo)
  const esc = Math.min(1, larguraMax / bmp.width)
  const c = document.createElement('canvas')
  c.width = Math.round(bmp.width * esc)
  c.height = Math.round(bmp.height * esc)
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height)
  bmp.close?.()
  return new Promise((ok) => c.toBlob(ok, 'image/webp', qualidade))
}

async function capaDoModelo(url, formato) {
  const box = document.createElement('div')
  box.style.cssText = 'position:fixed;left:-9999px;top:0;width:800px;height:600px'
  document.body.appendChild(box)
  const v = createViewer(box)
  try {
    await v.loadModel(url, formato)
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    return await v.snapshot()
  } finally {
    v.dispose()
    box.remove()
  }
}

async function enviarCapa(blob) {
  const path = `capas/${crypto.randomUUID()}.webp`
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, blob, { contentType: 'image/webp', cacheControl: CACHE })
  if (error) throw error
  return path
}

/* ---------- Roteador ---------- */

export function initPortal() {
  window.addEventListener('hashchange', (e) => {
    if (location.hash.startsWith('#/')) return location.reload()
    // O supabase-js limpa o hash do link de recuperação de senha: não recarregar
    if (e.oldURL.includes('access_token=')) return
    // Saindo de uma página interna sem ser por uma âncora dela (ex.: botão voltar)
    if (ativo && !document.getElementById(location.hash.slice(1))) location.reload()
  })

  const h = location.hash
  let rota = null

  if (h.startsWith('#/modelo/')) rota = () => paginaPublica(h.split('/')[2])
  else if (h === '#/loja') rota = paginaLoja
  else if (h === '#/carrinho') rota = () => paginaCarrinho()
  else if (h === '#/revendedor/carrinho') rota = () => paginaCarrinho(true)
  else if (h === '#/admin') rota = paginaAdmin
  else if (h.startsWith('#/revendedor/cadastro')) {
    const token = new URLSearchParams(h.split('?')[1] || '').get('token')
    rota = () => paginaRevendedorCadastro(token)
  } else if (h === '#/revendedor') rota = paginaRevendedor
  else if (h === '#/revendedor/redefinir' || (h.includes('access_token=') && h.includes('type=recovery'))) {
    // Link de recuperação de senha: o supabase-js consome os tokens do hash
    rota = paginaRedefinirSenha
  }

  if (!rota) return false
  ativo = true
  rota()
  return true
}

/* ---------- Galeria da página inicial ---------- */
export async function carregarGaleria(box, coluna = 'publico', textoVazio = 'Em breve, novos modelos por aqui.') {
  box.className = 'carrossel'
  box.innerHTML = htmlCarregando('Carregando modelos…', { tamanho: 96 })
  const { data, error } = await supabase
    .from('modelos')
    .select('id,nome,capa_path')
    .eq(coluna, true)
    .eq('somente_admin', false)
    .order('criado_em', { ascending: false })

  if (error) {
    console.error(error)
    box.innerHTML = '<p class="muted">Não foi possível carregar os modelos.</p>'
    return
  }
  if (!data.length) {
    box.innerHTML = `<p class="muted">${textoVazio}</p>`
    return
  }

  box.innerHTML = ''
  const prev = document.createElement('button')
  prev.className = 'car-btn prev'
  prev.setAttribute('aria-label', 'Anterior')
  prev.textContent = '‹'
  const next = document.createElement('button')
  next.className = 'car-btn next'
  next.setAttribute('aria-label', 'Próximo')
  next.textContent = '›'
  const track = document.createElement('div')
  track.className = 'car-track'

  for (const m of data) {
    const a = document.createElement('a')
    a.className = 'gcard'
    a.href = `#/modelo/${m.id}`
    a.title = m.nome

    if (m.capa_path) {
      const img = document.createElement('img')
      img.src = urlPublica(m.capa_path)
      img.alt = m.nome
      img.loading = 'lazy'
      img.decoding = 'async'
      img.width = 800
      img.height = 600
      img.draggable = false
      a.append(img)
    } else {
      const vazio = document.createElement('div')
      vazio.className = 'gvazio'
      vazio.textContent = '3D'
      a.append(vazio)
    }

    const leg = document.createElement('span')
    leg.className = 'glegenda'
    leg.textContent = m.nome
    a.append(leg)
    track.append(a)
  }

  box.append(prev, track, next)

  const passo = () => track.clientWidth * 0.8
  const rolar = (direcao) => track.scrollBy({
    left: direcao * passo(),
    behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
  })
  prev.onclick = () => rolar(-1)
  next.onclick = () => rolar(1)

  const atualizar = () => {
    prev.hidden = track.scrollLeft < 8
    next.hidden = track.scrollLeft + track.clientWidth >= track.scrollWidth - 8
  }
  track.addEventListener('scroll', atualizar, { passive: true })
  window.addEventListener('resize', atualizar)
  requestAnimationFrame(atualizar)
}

/* ---------- Página do cliente ---------- */

async function paginaPublica(id) {
  document.title = 'Visualizador 3D · Ao Cubo³'
  app().innerHTML = `
    <main class="portal" id="conteudo" tabindex="-1">
      ${topoPortal('<span class="portal-tag">VISUALIZADOR 3D</span>')}

      <section class="p-head">
        <span class="eyebrow">MODELO 3D</span>
        <h1 id="p-nome">Carregando…</h1>
        <p id="p-desc" class="muted"></p>
        <div id="p-loja" class="p-loja" hidden>
          <strong id="p-preco" class="produto-preco"></strong>
          <button id="add-cart" class="btn">Adicionar ao carrinho</button>
        </div>
      </section>

      <div class="viewer-wrap" id="wrap">
        <div id="viewer-3d"></div>

        <img class="viewer-logo" src="${LOGO_MARCA}" alt="" width="344" height="344">

        <div class="loading" id="loading" role="status" aria-live="polite" aria-busy="true">
          ${htmlOrb(220)}
          <div class="bar" aria-hidden="true"><span id="bar"></span></div>
          <small id="load-txt">Carregando modelo…</small>
        </div>

        <div class="hint">Arraste para girar · role para aproximar</div>

        <div class="swatches" id="swatches" role="group" aria-label="Cor do modelo">
          <button type="button" data-cor="0x4da3ff" style="--cor:#4da3ff" title="Azul" aria-label="Azul"></button>
          <button type="button" data-cor="0xe8eef5" style="--cor:#e8eef5" title="Branco" aria-label="Branco"></button>
          <button type="button" data-cor="0xff7a3d" style="--cor:#ff7a3d" title="Laranja" aria-label="Laranja"></button>
          <button type="button" data-cor="0x3ddc84" style="--cor:#3ddc84" title="Verde" aria-label="Verde"></button>
          <button type="button" data-cor="0x888f99" style="--cor:#888f99" title="Cinza" aria-label="Cinza"></button>
        </div>

        <div class="viewer-tools" role="toolbar" aria-label="Controles do visualizador">
          <button type="button" class="tool" data-act="iso">Reiniciar</button>
          <button type="button" class="tool" data-act="front">Frente</button>
          <button type="button" class="tool" data-act="side">Lado</button>
          <button type="button" class="tool" data-act="top">Topo</button>
          <button type="button" class="tool" data-act="girar" aria-pressed="false">Girar</button>
          <button type="button" class="tool on" data-act="grade" aria-pressed="true">Grade</button>
          <button type="button" class="tool" data-act="wire" aria-pressed="false">Malha</button>
          <button type="button" class="tool" data-act="full">Tela cheia</button>
        </div>
      </div>

      <div class="stats" id="stats"></div>

      <a class="btn zap" id="zap" target="_blank" rel="noopener">Falar com a Ao Cubo³ sobre este modelo</a>
      <footer class="portal-foot">${logoHtml}<span>Impressão 3D e Sistemas Digitais</span></footer>
    </main>`

  ligarContador()

  const nome = document.querySelector('#p-nome')
  const { data, error } = await supabase.rpc('modelo_por_id', { p_id: id }).maybeSingle()
  if (error || !data) {
    nome.textContent = 'Modelo não encontrado'
    document.querySelector('#loading').remove()
    return
  }

  document.title = `${data.nome} · Ao Cubo³`
  nome.textContent = data.nome
  document.querySelector('#p-desc').textContent = data.descricao || ''
  document.querySelector('#zap').href =
    `https://wa.me/${WHATSAPP}?text=` +
    encodeURIComponent(`Olá! Vi o modelo "${data.nome}" e gostaria de conversar sobre ele: ${location.href}`)

  if (data.disponivel !== false) {
    document.querySelector('#p-loja').hidden = false
    document.querySelector('#p-preco').textContent = fmtBRL(data.preco)
    const btn = document.querySelector('#add-cart')
    btn.onclick = async () => {
      let codigo = data.codigo
      if (codigo == null) {
        const r = await supabase.from('modelos').select('codigo').eq('id', data.id).maybeSingle()
        codigo = r.data?.codigo
      }
      adicionar({
        id: data.id,
        codigo,
        nome: data.nome,
        preco: data.preco ?? null,
        capa: urlPublica(data.capa_path),
      })
      btn.textContent = '✓ Adicionado ao carrinho'
      setTimeout(() => (btn.textContent = 'Adicionar ao carrinho'), 1800)
    }
  }

  const wrap = document.querySelector('#wrap')
  const viewer = createViewer(document.querySelector('#viewer-3d'))

  wrap.querySelectorAll('[data-act]').forEach((b) => {
    b.onclick = () => {
      const a = b.dataset.act
      if (['iso', 'front', 'side', 'top'].includes(a)) viewer.setView(a)
      else if (a === 'girar') {
        const on = viewer.toggleAutoRotate()
        b.classList.toggle('on', on)
        b.setAttribute('aria-pressed', String(on))
      } else if (a === 'grade') {
        const on = viewer.toggleGrid()
        b.classList.toggle('on', on)
        b.setAttribute('aria-pressed', String(on))
      } else if (a === 'wire') {
        const on = viewer.toggleWireframe()
        b.classList.toggle('on', on)
        b.setAttribute('aria-pressed', String(on))
      } else if (a === 'full') {
        document.fullscreenElement ? document.exitFullscreen() : wrap.requestFullscreen?.()
      }
    }
  })
  wrap.querySelectorAll('[data-cor]').forEach((b) => {
    b.onclick = () => viewer.setColor(Number(b.dataset.cor))
  })

  const bar = document.querySelector('#bar')
  const loading = document.querySelector('#loading')
  try {
    const d = await viewer.loadModel(urlPublica(data.arquivo_path), data.formato, (p) => {
      bar.style.width = Math.round(p * 100) + '%'
    })
    loading.remove()

    const unidade = data.formato === 'glb' ? '' : ' mm'
    const card = (rotulo, valor) =>
      `<div class="stat"><small>${rotulo}</small><strong>${valor}</strong></div>`
    document.querySelector('#stats').innerHTML =
      card('Largura', d.largura.toFixed(1) + unidade) +
      card('Profundidade', d.profundidade.toFixed(1) + unidade) +
      card('Altura', d.altura.toFixed(1) + unidade) +
      card('Formato', data.formato.toUpperCase())

    if (['3mf', 'glb'].includes(data.formato)) document.querySelector('#swatches').remove()
  } catch (e) {
    console.error(e)
    bar.parentElement.remove()
    loading.querySelector('.orb')?.remove()
    loading.setAttribute('aria-busy', 'false')
    document.querySelector('#load-txt').textContent = 'Não foi possível carregar o modelo.'
  }
}

/* ---------- Admin ---------- */

// `error` significa que não deu para verificar (RPC ausente, offline etc.)
async function verificarRevendedor() {
  try {
    const { data, error } = await supabase.rpc('revendedor_atual').maybeSingle()
    return { rev: data ?? null, error: error ?? null }
  } catch (error) {
    return { rev: null, error }
  }
}

function mostrarCarregando(texto) {
  app().innerHTML = `
    <main class="portal narrow" id="conteudo" tabindex="-1">
      ${htmlCarregando(texto, { tamanho: 180, classe: 'orb-loader-pagina' })}
    </main>`
}

async function paginaAdmin() {
  document.title = 'Área administrativa · Ao Cubo³'
  mostrarCarregando('Verificando seu acesso…')

  const { data, error: erroSessao } =
    await supabase.auth.getSession()

  if (erroSessao) return acessoIndisponivel(erroSessao)
  if (!data.session) return login()

  const { data: admin, error } =
    await supabase.rpc('eh_admin')

  if (error) return acessoIndisponivel(error)
  if (admin !== true) return semPermissao()

  painel()
}

function estadoAdmin({ titulo, texto, botoes }) {
  app().innerHTML = `
    <main class="portal narrow" id="conteudo" tabindex="-1">
      <section class="auth-card auth-estado">
        <h1>${esc(titulo)}</h1>
        <p class="muted">${esc(texto)}</p>
        <div class="auth-estado-acoes">${botoes}</div>
      </section>
    </main>`
}

function acessoIndisponivel(erro) {
  if (erro) console.error(erro)
  estadoAdmin({
    titulo: 'Não foi possível verificar seu acesso',
    texto: 'Tente novamente em instantes. Se o problema continuar, fale com o responsável pelo sistema.',
    botoes: '<button id="tentar" class="btn">Tentar novamente</button><button id="sair" class="btn btn-ghost">Sair</button>',
  })
  document.querySelector('#tentar').onclick = paginaAdmin
  document.querySelector('#sair').onclick = async () => {
    await supabase.auth.signOut()
    login()
  }
}

function semPermissao() {
  estadoAdmin({
    titulo: 'Sem permissão',
    texto: 'Esta conta não tem acesso à área administrativa.',
    botoes: '<button id="sair" class="btn btn-ghost">Sair</button>',
  })
  document.querySelector('#sair').onclick = async () => {
    await supabase.auth.signOut()
    login()
  }
}

function login(mensagem = '') {
  document.title = 'Área administrativa · Ao Cubo³'
  app().innerHTML = `
    <main class="portal narrow" id="conteudo" tabindex="-1">
      <section class="auth-card">
        <span class="eyebrow">ADMINISTRAÇÃO</span>
        <h1>Área administrativa</h1>
        <form id="f-login" class="form" novalidate>
          ${htmlCampo({ id: 'email', label: 'E-mail', type: 'email', autocomplete: 'username', inputmode: 'email', placeholder: 'seu@email.com' })}
          ${htmlCampo({ id: 'senha', label: 'Senha', senha: true, autocomplete: 'current-password', placeholder: 'Sua senha' })}
          <button type="submit" class="btn">Entrar</button>
          <p id="msg" class="form-msg" role="status" aria-live="polite">${esc(mensagem)}</p>
        </form>
      </section>
    </main>`

  const form = document.querySelector('#f-login')
  const btn = form.querySelector('button[type="submit"]')
  ligarMostrarSenha(form)
  validarNoBlur(form.querySelector('#email'), (v) => validarLogin({ email: v, senha: 'x' }).erros.email)

  form.onsubmit = async (e) => {
    e.preventDefault()
    if (btn.disabled) return
    const email = form.querySelector('#email').value
    const senha = form.querySelector('#senha').value
    const { erros } = validarLogin({ email, senha })
    aplicarErros(form, erros)
    if (Object.keys(erros).length) return focarPrimeiroInvalido(form, erros)

    const msg = form.querySelector('#msg')
    msg.textContent = ''
    bloquearBotao(btn, true, 'Entrando…')
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password: senha,
    })
    bloquearBotao(btn, false)
    if (error) {
      msg.textContent = mapearErroAuth(error)
      form.querySelector('#senha').focus()
      return
    }
    paginaAdmin()
  }
}

function painel() {
  document.title = 'Studio Admin · Ao Cubo³'
  app().innerHTML = `
    <main class="admin-shell" id="conteudo" tabindex="-1">
      <aside class="admin-sidebar" aria-label="Navegação administrativa">
        <a class="admin-brand" href="/" aria-label="Ao Cubo³ — início">
          <span class="admin-brand-mark">³</span>
          <span><strong>AO CUBO</strong><small>STUDIO ADMIN</small></span>
        </a>
        <div class="admin-side-label">ESPAÇO DE TRABALHO</div>
        <nav class="admin-nav">
          <a class="is-active" href="#admin-inicio"><span>⌂</span> Visão geral</a>
          <a href="#admin-cadastro"><span>＋</span> Novo modelo</a>
          <a href="#admin-catalogo"><span>▦</span> Catálogo 3D</a>
          <a href="#admin-pedidos"><span>▤</span> Pedidos</a>
          <a href="#admin-pagamentos"><span>＄</span> Pagamentos</a>
          <a href="#admin-clientes"><span>♧</span> Controle de clientes</a>
          <a href="#admin-revendedores"><span>♙</span> Revendedores</a>
        </nav>
        <div class="admin-sidebar-bottom">
          <div class="admin-status"><i></i><span>Sistema conectado</span></div>
          <button id="sair" class="admin-logout" type="button"><span>↗</span> Sair da conta</button>
        </div>
      </aside>

      <div class="admin-main">
        <header class="admin-topbar">
          <div class="admin-breadcrumb"><span>Ao Cubo³</span><b>/</b><strong>Administração</strong></div>
          <div class="admin-top-actions">
            <span class="admin-top-pill"><i></i> Ambiente administrativo</span>
            <div class="admin-avatar" aria-label="Administrador">AC</div>
          </div>
        </header>

        <div class="admin-content">
          <section class="admin-welcome" id="admin-inicio">
            <div>
              <span class="admin-kicker">CENTRAL DE CONTROLE</span>
              <h1>Bem-vindo ao Studio.</h1>
              <p>Gerencie seus modelos 3D, catálogo e parceiros em um só lugar.</p>
            </div>
            <a class="admin-primary-link" href="#admin-cadastro"><span>＋</span> Cadastrar modelo</a>
          </section>

          <section class="admin-stats" aria-label="Resumo do catálogo">
            <article class="admin-stat-card">
              <div class="admin-stat-top"><span>Modelos cadastrados</span><span class="admin-stat-icon">▦</span></div>
              <strong id="admin-total-modelos">—</strong>
              <small>Peças no seu acervo digital</small>
            </article>
            <article class="admin-stat-card">
              <div class="admin-stat-top"><span>Na loja</span><span class="admin-stat-icon">◈</span></div>
              <strong id="admin-total-loja">—</strong>
              <small>Modelos disponíveis para clientes</small>
            </article>
            <article class="admin-stat-card">
              <div class="admin-stat-top"><span>Na galeria</span><span class="admin-stat-icon">◎</span></div>
              <strong id="admin-total-publicos">—</strong>
              <small>Modelos visíveis no portal</small>
            </article>
            <article class="admin-stat-card">
              <div class="admin-stat-top"><span>Revendedores</span><span class="admin-stat-icon">♙</span></div>
              <strong id="admin-total-revendedores">—</strong>
              <small>Parceiros cadastrados</small>
            </article>
          </section>

          <section class="painel-bloco admin-panel-card" id="admin-cadastro">
            <div class="admin-section-heading">
              <div><span class="admin-kicker">CATÁLOGO</span><h2>Novo modelo</h2><p>Adicione uma peça ao seu acervo e configure onde ela será exibida.</p></div>
              <span class="admin-section-symbol">＋</span>
            </div>
            <form id="f-up" class="form">
              <div class="form-grid">
                <div class="campo" data-campo="nome">
                  <label for="nome">Nome da peça</label>
                  <input id="nome" name="nome" placeholder="Ex.: Vaso geométrico" required>
                </div>
                <div class="campo" data-campo="preco">
                  <label for="preco">Preço em R$ (opcional)</label>
                  <input id="preco" name="preco" type="number" step="0.01" min="0" placeholder="Vazio = Sob consulta" inputmode="decimal">
                </div>
                <div class="campo" data-campo="preco-rev">
                  <label for="preco-rev">Preço de revenda em R$ (opcional)</label>
                  <input id="preco-rev" name="preco-rev" type="number" step="0.01" min="0" placeholder="Vazio = usar desconto do revendedor" inputmode="decimal">
                </div>
              </div>
              <div class="campo" data-campo="desc">
                <label for="desc">Descrição (opcional)</label>
                <textarea id="desc" name="desc" rows="3" placeholder="Conte um pouco sobre a peça"></textarea>
              </div>
              <div class="form-grid">
                <div class="campo admin-file-field" data-campo="arq">
                  <label for="arq">Arquivo 3D <span>STL · OBJ · 3MF · GLB</span></label>
                  <input type="file" id="arq" name="arq" accept=".stl,.obj,.3mf,.glb" required>
                </div>
                <div class="campo admin-file-field" data-campo="capa">
                  <label for="capa">Imagem de capa <span>OPCIONAL</span></label>
                  <input type="file" id="capa" name="capa" accept="image/*">
                  <small class="campo-dica">Se ficar vazia, geramos a capa a partir do modelo 3D.</small>
                </div>
              </div>
              <fieldset class="checks admin-checks">
                <legend>Exibição e disponibilidade</legend>
                <label class="check"><input type="checkbox" id="pub"> Mostrar em "Visualizar modelos"</label>
                <label class="check"><input type="checkbox" id="dest"> Projetos em destaque</label>
                <label class="check"><input type="checkbox" id="vend"> Mais vendidos</label>
                <label class="check"><input type="checkbox" id="disp" checked> Disponível na loja</label>
                <label class="check"><input type="checkbox" id="somente-admin"> Exibir somente para administradores</label>
              </fieldset>
              <div class="admin-form-footer">
                <p id="msg" class="form-msg neutro" role="status" aria-live="polite"></p>
                <button type="submit" class="btn admin-submit">Enviar e gerar link <span>→</span></button>
              </div>
            </form>
          </section>

          <section class="painel-bloco admin-panel-card" id="admin-catalogo">
            <div class="admin-section-heading admin-catalog-heading">
              <div><span class="admin-kicker">ACERVO DIGITAL</span><h2>Modelos enviados</h2><p>Visualize e gerencie os modelos cadastrados.</p></div>
              <label class="admin-search"><span>⌕</span><input id="admin-busca-modelo" type="search" placeholder="Buscar modelo..." aria-label="Buscar modelo"></label>
            </div>
            ${htmlCatalogoAdmin()}
          </section>

          <section class="painel-bloco admin-panel-card" id="admin-pedidos">
            <div class="admin-section-heading"><div><span class="admin-kicker">COMERCIAL</span><h2>Pedidos de revendedores</h2><p>Acompanhe solicitações e atualize o andamento.</p></div></div>
            <div id="admin-pedidos-lista" aria-live="polite"><p class="muted">Carregando pedidos…</p></div>
          </section>

          <section class="painel-bloco admin-panel-card" id="admin-pagamentos">
            <div class="admin-section-heading"><div><span class="admin-kicker">FINANCEIRO</span><h2>Pagamentos</h2><p>Pagamentos de compras adiantadas e valores pendentes de repasse.</p></div></div>
            <div id="admin-pagamentos-lista" aria-live="polite"><p class="muted">Carregando pagamentos…</p></div>
          </section>
          <section class="painel-bloco admin-panel-card" id="admin-clientes">
            <div class="admin-section-heading"><div><span class="admin-kicker">CONTAS A RECEBER</span><h2>Controle de clientes</h2><p>Saldo acumulado, pedidos em aberto e baixa de repasses por revendedor.</p></div></div>
            <div id="admin-clientes-lista" aria-live="polite"><p class="muted">Carregando clientes…</p></div>
          </section>
          <section class="painel-bloco admin-panel-card" id="admin-revendedores">
            <div class="admin-section-heading">
              <div><span class="admin-kicker">REDE DE PARCEIROS</span><h2>Revendedores</h2><p>Gerencie acessos, convites e condições comerciais.</p></div>
              <span class="admin-section-symbol">♙</span>
            </div>
            ${htmlSecaoRevendedores()}
          </section>
          <footer class="admin-footer"><span>AO CUBO³</span><span>Impressões 3D · Studio Admin</span></footer>
        </div>
      </div>
    </main>`

  document.querySelector('#sair').onclick = async () => {
    await supabase.auth.signOut()
    login()
  }

  document.querySelectorAll('.admin-nav a').forEach((link) => {
    link.addEventListener('click', () => {
      document.querySelectorAll('.admin-nav a').forEach((item) => item.classList.remove('is-active'))
      link.classList.add('is-active')
    })
  })

  const catalogo = initCatalogoAdmin({
    capaDoModelo, enviarCapa, paraWebp, paraNumero, linkDe, aoMudar: atualizarResumoAdmin,
  })

  document.querySelector('#f-up').onsubmit = async (e) => {
    e.preventDefault()
    const form = e.target
    const btn = form.querySelector('button[type="submit"]')
    const msg = document.querySelector('#msg')
    const file = document.querySelector('#arq').files[0]
    const capaFile = document.querySelector('#capa').files[0]
    if (!file) { msg.textContent = 'Escolha um arquivo 3D.'; return }
    const formato = file.name.split('.').pop().toLowerCase()
    if (!FORMATOS.includes(formato)) { msg.textContent = 'Formato não suportado.'; return }

    const preco = paraNumero(document.querySelector('#preco').value)
    const precoRevenda = paraNumero(document.querySelector('#preco-rev').value)
    if (Number.isNaN(preco) || Number.isNaN(precoRevenda)) {
      msg.textContent = 'Preço inválido.'
      return
    }

    btn.disabled = true
    let path, capaPath
    try {
      msg.textContent = 'Enviando modelo…'
      path = `${crypto.randomUUID()}.${formato}`
      const up = await supabase.storage.from(BUCKET).upload(path, file, { cacheControl: CACHE })
      if (up.error) throw up.error

      msg.textContent = 'Gerando capa em WebP…'
      let blob
      if (capaFile) {
        blob = await paraWebp(capaFile)
      } else {
        const objUrl = URL.createObjectURL(file)
        try { blob = await capaDoModelo(objUrl, formato) } finally { URL.revokeObjectURL(objUrl) }
      }
      capaPath = await enviarCapa(blob)

      const ins = await supabase.from('modelos').insert({
        nome: document.querySelector('#nome').value.trim(),
        descricao: document.querySelector('#desc').value,
        arquivo_path: path,
        formato,
        capa_path: capaPath,
        publico: document.querySelector('#pub').checked,
        somente_admin: document.querySelector('#somente-admin').checked,
        destaque: document.querySelector('#dest').checked,
        mais_vendido: document.querySelector('#vend').checked,
        disponivel: document.querySelector('#disp').checked,
        preco,
        preco_revenda: precoRevenda,
      })
      if (ins.error) throw ins.error

      msg.textContent = 'Modelo enviado!'
      form.reset()
      catalogo.recarregar()
      atualizarResumoAdmin()
    } catch (err) {
      console.error(err)
      const lixo = [path, capaPath].filter(Boolean)
      if (lixo.length) await supabase.storage.from(BUCKET).remove(lixo)
      msg.textContent = 'Erro: ' + (err.message || err)
    } finally {
      btn.disabled = false
    }
  }

  atualizarResumoAdmin()
  initSecaoRevendedores()
  carregarPedidosAdmin()
  carregarPagamentosAdmin()
  carregarControleClientes()
}

async function carregarPedidosAdmin() {
  const lista = document.querySelector('#admin-pedidos-lista')
  if (!lista) return
  const { data, error } = await supabase
    .from('pedidos_revendedores')
    .select('id,usuario_id,revendedor_id,revendedor_nome,itens,total,status,criado_em,modalidade_pagamento,forma_pagamento,pagamento_status,tipo_entrega,endereco_entrega,troco_para')
    .order('criado_em', { ascending: false })
    .limit(100)
  lista.innerHTML = ''
  if (error) {
    const p = document.createElement('p'); p.className = 'muted'
    p.textContent = `Não foi possível carregar os pedidos: ${error.message}`; lista.append(p); return
  }
  if (!data?.length) { lista.innerHTML = '<p class="muted">Nenhum pedido registrado.</p>'; return }
  const estados = ['recebido', 'em_analise', 'aprovado', 'em_producao', 'enviado', 'concluido', 'cancelado']
  const nomes = { recebido: 'Recebido', em_analise: 'Em análise', aprovado: 'Aprovado', em_producao: 'Em produção', enviado: 'Enviado', concluido: 'Concluído', cancelado: 'Cancelado' }
  for (const pedido of data) {
    const card = document.createElement('article'); card.className = 'admin-order'
    const head = document.createElement('div'); head.className = 'admin-order-head'
    const title = document.createElement('strong'); title.textContent = `#${String(pedido.id).slice(0,8).toUpperCase()} · ${pedido.revendedor_nome}`
    const date = document.createElement('span'); date.className = 'muted'; date.textContent = new Date(pedido.criado_em).toLocaleString('pt-BR')
    head.append(title, date)
    const itens = document.createElement('p'); itens.textContent = (Array.isArray(pedido.itens) ? pedido.itens : []).map(i => `${i.nome} × ${i.qtd}`).join(' · ') || 'Itens não informados'
    const total = document.createElement('strong'); total.textContent = pedido.total == null ? 'Total sob consulta' : Number(pedido.total).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})
    const select = document.createElement('select'); select.setAttribute('aria-label', 'Status do pedido')
    for (const st of estados) { const opt = document.createElement('option'); opt.value=st; opt.textContent=nomes[st]; select.append(opt) }
    select.value = estados.includes(pedido.status) ? pedido.status : 'recebido'
    select.onchange = async () => { select.disabled=true; const {error} = await supabase.from('pedidos_revendedores').update({status:select.value}).eq('id',pedido.id); select.disabled=false; if(error){alert('Não foi possível atualizar: '+error.message); select.value=pedido.status} else pedido.status=select.value }
    const comercial = document.createElement('p')
    comercial.className = 'muted'
    comercial.textContent = pedido.modalidade_pagamento === 'repasse'
      ? 'Modalidade: Repasse · pagamento posterior'
      : `Modalidade: Compra adiantada · ${pedido.forma_pagamento === 'dinheiro' ? 'Dinheiro' : 'PIX'}`
    const entregaInfo = document.createElement('p')
    entregaInfo.className = 'muted'
    entregaInfo.textContent = pedido.tipo_entrega === 'entrega'
      ? `Entrega: ${pedido.endereco_entrega || 'endereço não informado'}`
      : 'Entrega: retirada / combinar'
    card.append(head, itens, total, comercial, entregaInfo, select); lista.append(card)
  }
}


async function carregarPagamentosAdmin() {
  const lista = document.querySelector('#admin-pagamentos-lista')
  if (!lista) return
  const { data, error } = await supabase.from('pedidos_revendedores')
    .select('id,revendedor_id,revendedor_nome,total,modalidade_pagamento,forma_pagamento,pagamento_status,criado_em')
    .order('criado_em', { ascending: false }).limit(200)
  lista.innerHTML = ''
  if (error) { lista.textContent = `Não foi possível carregar pagamentos: ${error.message}`; return }
  if (!data?.length) { lista.textContent = 'Nenhum lançamento financeiro.'; return }
  for (const p of data) {
    const card = document.createElement('article'); card.className = 'admin-order'
    const nome = document.createElement('strong')
    nome.textContent = `${p.revendedor_nome} · ${p.total == null ? 'Sob consulta' : Number(p.total).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})}`
    const info = document.createElement('p'); info.className = 'muted'
    info.textContent = p.modalidade_pagamento === 'repasse'
      ? 'Repasse · forma de pagamento não aplicável · saldo a receber'
      : `Compra adiantada · ${p.forma_pagamento === 'dinheiro' ? 'Dinheiro' : 'PIX'}`
    const status = document.createElement('select')
    status.setAttribute('aria-label', 'Situação do pagamento')
    for (const [v,t] of [['aguardando','Aguardando'],['pendente','Pendente'],['pago','Pago'],['cancelado','Cancelado']]) {
      const o=document.createElement('option'); o.value=v; o.textContent=t; status.append(o)
    }
    status.value = p.pagamento_status || (p.modalidade_pagamento === 'repasse' ? 'pendente' : 'aguardando')
    status.onchange = async () => {
      status.disabled=true
      const {error:e} = await supabase.from('pedidos_revendedores').update({pagamento_status:status.value}).eq('id',p.id)
      status.disabled=false
      if(e){alert('Falha ao atualizar pagamento: '+e.message); status.value=p.pagamento_status || 'aguardando'}
      else p.pagamento_status=status.value
    }
    card.append(nome, info, status); lista.append(card)
  }
}

async function carregarControleClientes() {
  const lista = document.querySelector('#admin-clientes-lista')
  if (!lista) return
  const [rv, pedidos] = await Promise.all([
    supabase.from('revendedores').select('id,nome,email,modalidade_pagamento,ativo').order('nome'),
    supabase.from('pedidos_revendedores').select('revendedor_id,total,pagamento_status,modalidade_pagamento')
  ])
  lista.innerHTML = ''
  if (rv.error || pedidos.error) {
    lista.textContent = `Não foi possível carregar o controle: ${(rv.error || pedidos.error).message}`
    return
  }
  if (!rv.data?.length) { lista.textContent = 'Nenhum cliente cadastrado.'; return }
  for (const r of rv.data) {
    const lanc = (pedidos.data || []).filter(p => p.revendedor_id === r.id && p.modalidade_pagamento === 'repasse' && p.pagamento_status !== 'pago' && p.pagamento_status !== 'cancelado')
    const saldo = lanc.reduce((s,p) => s + (Number(p.total) || 0), 0)
    const card = document.createElement('article'); card.className = 'admin-order'
    const nome = document.createElement('strong'); nome.textContent = r.nome
    const email = document.createElement('p'); email.className = 'muted'; email.textContent = r.email || 'Sem e-mail'
    const tipo = document.createElement('p'); tipo.className = 'muted'; tipo.textContent = r.modalidade_pagamento === 'repasse' ? 'Repasse' : 'Compra adiantada'
    const saldoEl = document.createElement('strong'); saldoEl.textContent = `Saldo de repasse em aberto: ${saldo.toLocaleString('pt-BR',{style:'currency',currency:'BRL'})}`
    const qtd = document.createElement('p'); qtd.className = 'muted'; qtd.textContent = `${lanc.length} pedido(s) pendente(s)`
    const quitar = document.createElement('button'); quitar.type='button'; quitar.className='btn small'; quitar.textContent='Dar baixa nos repasses'
    quitar.disabled = !lanc.length
    quitar.onclick = async () => {
      if (!confirm(`Confirmar recebimento de ${saldo.toLocaleString('pt-BR',{style:'currency',currency:'BRL'})} de ${r.nome}?`)) return
      quitar.disabled=true
      const ids = lanc.map(p => p.id)
      const {error:e} = await supabase.from('pedidos_revendedores').update({pagamento_status:'pago'}).in('id',ids)
      if(e){alert('Não foi possível dar baixa: '+e.message); quitar.disabled=false}
      else carregarControleClientes()
    }
    card.append(nome,email,tipo,saldoEl,qtd,quitar); lista.append(card)
  }
}

async function atualizarResumoAdmin() {
  const [modelos, revendedores] = await Promise.all([
    supabase.from('modelos').select('id,publico,disponivel,somente_admin'),
    supabase.from('revendedores').select('id'),
  ])
  if (modelos.error) console.warn('Resumo de modelos indisponível:', modelos.error)
  if (revendedores.error) console.warn('Resumo de revendedores indisponível:', revendedores.error)
  const itens = modelos.data || []
  const set = (id, valor) => {
    const el = document.getElementById(id)
    if (el) el.textContent = String(valor)
  }
  set('admin-total-modelos', modelos.error ? '—' : itens.length)
  set('admin-total-loja', modelos.error ? '—' : itens.filter((m) => m.disponivel).length)
  set('admin-total-publicos', modelos.error ? '—' : itens.filter((m) => m.publico && !m.somente_admin).length)
  set('admin-total-revendedores', revendedores.error ? '—' : (revendedores.data || []).length)
}
