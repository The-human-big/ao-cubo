import { supabase, urlPublica, definirLembrar, esquecerPreferenciaLembrar } from './supabase.js'
import { adicionar, ligarContador, fmtBRL, removerAtacado } from './carrinho.js'
import { topoPortal } from './topo.js'
import { htmlCarregando } from './orb.js'
import {
  htmlCampo, ligarMostrarSenha, aplicarErros, focarPrimeiroInvalido, validarNoBlur, bloquearBotao,
} from './form.js'
import {
  esc, normalizarEmail, validarLogin, validarCadastro, validarReset, precoRevenda,
  mapearErroAuth, mapearCampos,
} from './util.js'

const app = () => document.querySelector('#app')

/* ---------- Auxiliares de tela ---------- */

function montar(html, { largura = 'narrow', topo = true, extraTopo = '', atacado = false } = {}) {
  app().innerHTML = `
    <main class="portal ${largura}" id="conteudo" tabindex="-1">
      ${topo ? topoPortal(extraTopo, { atacado }) : ''}
      ${html}
    </main>`
  ligarContador()
}

function cardEstado({ eyebrow = '', titulo, texto, acoes = '' }) {
  return `
    <section class="auth-card auth-estado">
      ${eyebrow ? `<span class="eyebrow">${esc(eyebrow)}</span>` : ''}
      <h1>${esc(titulo)}</h1>
      <p class="muted">${esc(texto)}</p>
      <div class="auth-estado-acoes">${acoes}</div>
    </section>`
}

async function sair(mensagem = '') {
  await supabase.auth.signOut()
  removerAtacado() // não deixa preço de atacado no carrinho depois de sair
  esquecerPreferenciaLembrar()
  await paginaRevendedor(mensagem)
}

/* ---------- Login do revendedor ---------- */

export async function paginaRevendedor(mensagemInicial = '', emailInicial = '') {
  document.title = 'Entrar · Área do revendedor · Ao Cubo³'
  montar(htmlCarregando('Verificando seu acesso…', { tamanho: 180, classe: 'orb-loader-pagina' }), { largura: 'narrow' })

  const { data: { user }, error: erroUser } = await supabase.auth.getUser().catch((err) => ({ data: { user: null }, error: err }))
  if (!user && !mensagemInicial && erroUser && (erroUser.status === 401 || /expired|jwt/i.test(erroUser.message || ''))) {
    mensagemInicial = 'Sua sessão expirou. Entre novamente.'
  }

  /* ---------- Já autenticado: valida vínculo de revendedor ---------- */
  if (user) {
    const { data: rev, error } = await supabase.rpc('revendedor_atual').maybeSingle()

    if (error) {
      console.error(error)
      const expirou = error.status === 401 || error.code === 'PGRST301' || /jwt|expired/i.test(error.message || '')
      document.title = 'Área do revendedor · Ao Cubo³'
      montar(cardEstado(expirou
        ? {
            eyebrow: 'ÁREA DO REVENDEDOR',
            titulo: 'Sua sessão expirou',
            texto: 'Entre novamente para continuar acessando o catálogo de atacado.',
            acoes: '<button id="rev-entrar-de-novo" type="button" class="btn">Entrar novamente</button>',
          }
        : {
            eyebrow: 'ÁREA DO REVENDEDOR',
            titulo: 'Não foi possível verificar seu acesso',
            texto: 'Tente novamente em instantes. Se o problema continuar, fale com o administrador.',
            acoes: '<button id="rev-tentar" type="button" class="btn">Tentar novamente</button><button id="rev-sair-estado" type="button" class="btn btn-ghost">Sair</button>',
          }))
      if (expirou) {
        await supabase.auth.signOut()
        removerAtacado()
        document.querySelector('#rev-entrar-de-novo')?.addEventListener('click', () => paginaRevendedor('Sua sessão expirou. Entre novamente.'))
      }
      document.querySelector('#rev-tentar')?.addEventListener('click', () => paginaRevendedor())
      document.querySelector('#rev-sair-estado')?.addEventListener('click', () => sair())
      return
    }

    if (!rev) {
      document.title = 'Acesso negado · Ao Cubo³'
      montar(cardEstado({
        eyebrow: 'ÁREA DO REVENDEDOR',
        titulo: 'Acesso negado',
        texto: 'Esta conta não está habilitada como revendedor. Fale com o administrador.',
        acoes: '<a href="#/" class="btn">Voltar ao site</a><button id="rev-sair-403" type="button" class="btn btn-ghost">Sair</button>',
      }))
      document.querySelector('#rev-sair-403')?.addEventListener('click', () => sair())
      return
    }

    return paginaCatalogo(rev)
  }

  /* ---------- Formulário de login ---------- */
  montar(`
    <section class="auth-card rev-login">
      <span class="eyebrow">ÁREA DO REVENDEDOR</span>
      <h1>Entrar</h1>
      <p class="muted">Acesse com seu e-mail e senha de revendedor.</p>

      <form id="f-login-rev" class="form" novalidate>
        ${htmlCampo({
          id: 'rev-email', label: 'E-mail', type: 'email', autocomplete: 'username',
          inputmode: 'email', placeholder: 'seu@email.com', autofocus: true,
          value: normalizarEmail(emailInicial),
        })}
        ${htmlCampo({
          id: 'rev-senha', label: 'Senha', senha: true, autocomplete: 'current-password',
          placeholder: 'Sua senha',
        })}

        <div class="form-opcoes">
          <label class="check" for="rev-lembrar">
            <input type="checkbox" id="rev-lembrar" name="lembrar" checked>
            <span>Lembrar de mim neste dispositivo</span>
          </label>
          <button type="button" class="link-btn" id="rev-esqueci">Esqueci minha senha</button>
        </div>

        <button type="submit" class="btn">Entrar</button>
        <p id="msg-rev" class="form-msg" role="alert" aria-live="assertive">${esc(mensagemInicial)}</p>
      </form>

      <p class="muted rev-ajuda">
        Ainda não tem senha? Peça o link de cadastro ao administrador.
      </p>
    </section>`, { extraTopo: '<a href="#/loja" class="btn small btn-ghost">← Loja</a>' })

  const form = document.querySelector('#f-login-rev')
  const btn = form.querySelector('button[type="submit"]')
  const msg = form.querySelector('#msg-rev')
  const inputEmail = form.querySelector('#rev-email')
  const inputSenha = form.querySelector('#rev-senha')

  ligarMostrarSenha(form)
  validarNoBlur(inputEmail, (v) => validarLogin({ email: v, senha: 'x' }).erros.email)
  inputEmail.addEventListener('input', () => { if (msg.textContent) msg.textContent = '' })

  document.querySelector('#rev-esqueci').onclick = () => telaEsqueciSenha(inputEmail.value)

  form.onsubmit = async (e) => {
    e.preventDefault()
    if (btn.disabled) return // bloqueia envio duplo

    const email = inputEmail.value
    const senha = inputSenha.value
    const { erros: errosLogicos } = validarLogin({ email, senha })
    const erros = mapearCampos(errosLogicos, { email: 'rev-email', senha: 'rev-senha' })
    aplicarErros(form, erros)
    if (Object.keys(erros).length) {
      focarPrimeiroInvalido(form, erros)
      return
    }

    msg.textContent = ''
    definirLembrar(form.querySelector('#rev-lembrar').checked)
    bloquearBotao(btn, true, 'Entrando…')
    let resultado
    try {
      resultado = await supabase.auth.signInWithPassword({
        email: normalizarEmail(email),
        password: senha,
      })
    } catch (err) {
      resultado = { error: err }
    }
    bloquearBotao(btn, false)

    if (resultado.error) {
      msg.textContent = mapearErroAuth(resultado.error)
      inputSenha.focus()
      return
    }
    // Sucesso: segue para o catálogo de atacado (dashboard do revendedor)
    await paginaRevendedor()
  }
}

/* ---------- Esqueci minha senha ---------- */

function telaEsqueciSenha(emailInicial = '') {
  document.title = 'Recuperar senha · Área do revendedor · Ao Cubo³'
  montar(`
    <section class="auth-card rev-login">
      <span class="eyebrow">ÁREA DO REVENDEDOR</span>
      <h1>Recuperar senha</h1>
      <p class="muted">Informe o e-mail cadastrado como revendedor. Enviaremos um link para você criar uma nova senha.</p>

      <form id="f-esqueci" class="form" novalidate>
        ${htmlCampo({
          id: 'rev-rec-email', label: 'E-mail', type: 'email', autocomplete: 'username',
          inputmode: 'email', placeholder: 'seu@email.com', value: normalizarEmail(emailInicial),
          dica: 'Se o e-mail estiver cadastrado, o link chega em alguns minutos. Confira também o spam.',
        })}
        <button type="submit" class="btn">Enviar link de recuperação</button>
        <p id="msg-rec" class="form-msg" role="status" aria-live="polite"></p>
      </form>

      <p class="rev-ajuda"><button type="button" id="rev-voltar-login" class="link-btn">← Voltar para o login</button></p>
    </section>`, { extraTopo: '<a href="#/loja" class="btn small btn-ghost">← Loja</a>' })

  const form = document.querySelector('#f-esqueci')
  const btn = form.querySelector('button[type="submit"]')
  const msg = form.querySelector('#msg-rec')
  const input = form.querySelector('#rev-rec-email')

  document.querySelector('#rev-voltar-login').onclick = () => paginaRevendedor('', input.value)

  ligarMostrarSenha(form)
  validarNoBlur(input, (v) => validarLogin({ email: v, senha: 'x' }).erros.email)

  form.onsubmit = async (e) => {
    e.preventDefault()
    if (btn.disabled) return
    msg.classList.remove('ok')
    const email = normalizarEmail(input.value)
    const { erros: errosLogicos } = validarLogin({ email, senha: 'x' })
    const erros = mapearCampos(errosLogicos, { email: 'rev-rec-email' })
    aplicarErros(form, erros)
    if (Object.keys(erros).length) return focarPrimeiroInvalido(form, erros)

    msg.textContent = ''
    bloquearBotao(btn, true, 'Enviando…')
    let error = null
    try {
      const r = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${location.origin}${location.pathname}`,
      })
      error = r.error
    } catch (err) {
      error = err
    }
    bloquearBotao(btn, false)

    if (error) {
      // Não revela se o e-mail existe; só informa falha de rede/limite quando aplicável
      const texto = mapearErroAuth(error)
      msg.textContent = texto
      return
    }
    msg.classList.add('ok')
    msg.textContent = 'Se este e-mail estiver cadastrado, enviaremos um link para redefinir a senha. Verifique sua caixa de entrada.'
  }
}

/* ---------- Redefinir senha (link do e-mail de recuperação) ---------- */

export async function paginaRedefinirSenha() {
  document.title = 'Redefinir senha · Área do revendedor · Ao Cubo³'
  montar(htmlCarregando('Verificando o link…', { tamanho: 180, classe: 'orb-loader-pagina' }), { largura: 'narrow' })

  // O supabase-js lê os tokens do link (#access_token=...&type=recovery) ao inicializar
  const { data: { session } } = await supabase.auth.getSession().catch(() => ({ data: { session: null } }))

  if (!session) {
    montar(cardEstado({
      eyebrow: 'ÁREA DO REVENDEDOR',
      titulo: 'Link inválido ou expirado',
      texto: 'Este link de recuperação não é mais válido. Peça um novo link na tela de login.',
      acoes: '<a href="#/revendedor" class="btn">Ir para o login</a>',
    }))
    return
  }

  montar(`
    <section class="auth-card rev-login">
      <span class="eyebrow">ÁREA DO REVENDEDOR</span>
      <h1>Redefinir senha</h1>
      <p class="muted">Crie uma nova senha para acessar o catálogo de atacado.</p>

      <form id="f-reset-rev" class="form" novalidate>
        ${htmlCampo({
          id: 'rev-nova-senha', label: 'Nova senha', senha: true, autocomplete: 'new-password',
          placeholder: 'Mínimo 6 caracteres', dica: 'Use pelo menos 6 caracteres.',
        })}
        ${htmlCampo({
          id: 'rev-nova-senha2', label: 'Confirme a nova senha', senha: true, autocomplete: 'new-password',
          placeholder: 'Repita a nova senha',
        })}
        <button type="submit" class="btn">Salvar nova senha</button>
        <p id="msg-reset" class="form-msg" role="alert" aria-live="assertive"></p>
      </form>
    </section>`, { extraTopo: '' })

  const form = document.querySelector('#f-reset-rev')
  const btn = form.querySelector('button[type="submit"]')
  const msg = form.querySelector('#msg-reset')
  const campoSenha = form.querySelector('#rev-nova-senha')
  const campoSenha2 = form.querySelector('#rev-nova-senha2')

  ligarMostrarSenha(form)

  form.onsubmit = async (e) => {
    e.preventDefault()
    if (btn.disabled) return
    msg.classList.remove('ok')
    const { erros: errosLogicos } = validarReset({ senha: campoSenha.value, senha2: campoSenha2.value })
    const erros = mapearCampos(errosLogicos, { senha: 'rev-nova-senha', senha2: 'rev-nova-senha2' })
    aplicarErros(form, erros)
    if (Object.keys(erros).length) return focarPrimeiroInvalido(form, erros)

    msg.textContent = ''
    bloquearBotao(btn, true, 'Salvando…')
    let error = null
    try {
      const r = await supabase.auth.updateUser({ password: campoSenha.value })
      error = r.error
    } catch (err) {
      error = err
    }
    if (error) {
      bloquearBotao(btn, false)
      msg.textContent = mapearErroAuth(error)
      return
    }
    msg.classList.add('ok')
    msg.textContent = 'Senha atualizada! Redirecionando…'
    setTimeout(async () => {
      bloquearBotao(btn, false)
      removerAtacado()
      if (location.hash === '#/revendedor') await paginaRevendedor()
      else location.hash = '#/revendedor'
    }, 900)
  }
}

/* ---------- Portal B2B do revendedor ---------- */

const statusPedido = (status) => ({
  recebido: 'Recebido',
  em_analise: 'Em análise',
  aprovado: 'Aprovado',
  em_producao: 'Em produção',
  enviado: 'Enviado',
  concluido: 'Concluído',
  cancelado: 'Cancelado',
}[status] || 'Aguardando contato')

function dataBR(valor) {
  if (!valor) return 'Data indisponível'
  return new Date(valor).toLocaleString('pt-BR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

async function paginaCatalogo(rev) {
  document.title = 'Portal B2B · Ao Cubo³'
  const { data: { user } } = await supabase.auth.getUser()
  const desconto = Number(rev.desconto) || 0

  montar(`
    <section class="b2b-welcome">
      <div>
        <span class="eyebrow">PORTAL EXCLUSIVO · AO CUBO³</span>
        <h1>Olá, ${esc(rev.nome)}.</h1>
        <p class="muted">Seu espaço comercial para consultar preços especiais e solicitar pedidos.</p>
      </div>
      <span class="b2b-account-status"><span></span> Conta ativa</span>
    </section>

    <nav class="b2b-nav" aria-label="Navegação do portal do revendedor">
      <a href="#rev-catalogo">Catálogo</a>
      <a href="#rev-pedidos">Meus pedidos</a>
      <a href="#rev-conta">Minha conta</a>
      <a href="#/revendedor/carrinho">Carrinho <span id="rev-nav-cart"></span></a>
    </nav>

    <section class="b2b-metrics" aria-label="Resumo da conta">
      <article class="b2b-metric">
        <span class="muted">Condição comercial</span>
        <strong>${desconto.toLocaleString('pt-BR')}% <small>de desconto padrão</small></strong>
      </article>
      <article class="b2b-metric">
        <span class="muted">Acesso</span>
        <strong>Atacado <small>catálogo exclusivo</small></strong>
      </article>
      <article class="b2b-metric">
        <span class="muted">Empresa</span>
        <strong>${esc(rev.nome)}</strong>
      </article>
    </section>

    <section class="b2b-section" id="rev-catalogo">
      <div class="b2b-section-head">
        <div>
          <span class="eyebrow">PREÇOS ESPECIAIS</span>
          <h2>Catálogo de atacado</h2>
          <p class="muted">Os valores exibidos já consideram sua condição comercial.</p>
        </div>
        <a href="#/revendedor/carrinho" class="btn small btn-ghost">Ver carrinho</a>
      </div>
      <label class="b2b-search">
        <span>Buscar produto</span>
        <input id="rev-busca" type="search" placeholder="Digite o nome do produto…" autocomplete="off">
      </label>
      <div id="rev-grid" class="loja-grid" aria-busy="true">${htmlCarregando('Carregando produtos…', { tamanho: 128 })}</div>
    </section>

    <section class="b2b-section" id="rev-pedidos">
      <div class="b2b-section-head">
        <div>
          <span class="eyebrow">ACOMPANHAMENTO</span>
          <h2>Meus pedidos</h2>
          <p class="muted">Consulte as solicitações registradas nesta conta.</p>
        </div>
      </div>
      <div id="rev-historico" class="b2b-orders" aria-busy="true">
        ${htmlCarregando('Consultando seus pedidos…', { tamanho: 72, classe: 'orb-loader-lista' })}
      </div>
    </section>

    <section class="b2b-section" id="rev-conta">
      <div class="b2b-section-head">
        <div>
          <span class="eyebrow">DADOS CADASTRAIS</span>
          <h2>Minha conta</h2>
        </div>
      </div>
      <div class="b2b-account">
        <div><span class="muted">Empresa / revendedor</span><strong>${esc(rev.nome)}</strong></div>
        <div><span class="muted">E-mail de acesso</span><strong>${esc(rev.email || user?.email || '—')}</strong></div>
        <div><span class="muted">Desconto padrão</span><strong>${desconto.toLocaleString('pt-BR')}%</strong></div>
      </div>
      <p class="muted b2b-help">Para alterar seus dados ou negociar condições comerciais, entre em contato com a Ao Cubo³.</p>
    </section>`,
  {
    largura: '',
    atacado: true,
    extraTopo: '<a href="#/revendedor/carrinho" class="btn small btn-ghost">Carrinho</a><button id="sair-rev" type="button" class="btn small btn-ghost">Sair</button>',
  })

  document.querySelector('#sair-rev').onclick = () => sair()
  document.querySelector('#rev-nav-cart').textContent = ''

  const grid = document.querySelector('#rev-grid')
  const historico = document.querySelector('#rev-historico')
  const busca = document.querySelector('#rev-busca')

  const { data: produtos, error: errP } = await supabase
    .from('modelos')
    .select('id,codigo,nome,preco,preco_revenda,capa_path,somente_admin')
    .eq('disponivel', true)
    .eq('somente_admin', false)
    .order('criado_em', { ascending: false })

  grid.setAttribute('aria-busy', 'false')

  if (errP) {
    console.error(errP)
    const expirou = errP.status === 401 || errP.code === 'PGRST301' || /jwt|expired/i.test(errP.message || '')
    if (expirou) return sair('Sua sessão expirou. Entre novamente.')
    grid.innerHTML = '<p class="muted">Não foi possível carregar os produtos. Tente novamente em instantes.</p>'
  } else if (!produtos.length) {
    grid.innerHTML = '<p class="muted">Nenhum produto disponível ainda.</p>'
  } else {
    function renderProdutos() {
      const termo = busca.value.trim().toLocaleLowerCase('pt-BR')
      const filtrados = produtos.filter((m) => m.nome.toLocaleLowerCase('pt-BR').includes(termo))
      grid.innerHTML = ''
      if (!filtrados.length) {
        grid.innerHTML = '<p class="muted">Nenhum produto corresponde à sua busca.</p>'
        return
      }

      for (const m of filtrados) {
        const precoRev = precoRevenda(m, rev.desconto)
        const card = document.createElement('article')
        card.className = 'produto-card'

        const link = document.createElement('a')
        link.href = `#/modelo/${m.id}`
        link.className = 'produto-img'
        link.setAttribute('aria-label', `Ver ${m.nome}`)
        if (m.capa_path) {
          const img = document.createElement('img')
          img.src = urlPublica(m.capa_path)
          img.alt = ''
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
        const nome = document.createElement('h2')
        nome.className = 'produto-nome'
        nome.textContent = m.nome

        const preco = document.createElement('strong')
        preco.className = 'produto-preco'
        preco.textContent = fmtBRL(precoRev)
        info.append(nome)

        if (m.preco != null && precoRev != null && precoRev < m.preco) {
          const antigo = document.createElement('span')
          antigo.className = 'produto-preco-antigo'
          antigo.textContent = `Varejo: ${fmtBRL(m.preco)}`
          info.append(antigo)
        }
        info.append(preco)

        const btn = document.createElement('button')
        btn.type = 'button'
        btn.className = 'btn small'
        btn.textContent = 'Adicionar ao carrinho'
        btn.setAttribute('aria-label', `Adicionar ${m.nome} ao carrinho`)
        let timer = null
        btn.onclick = () => {
          adicionar({
            id: `${m.id}:rev`,
            codigo: m.codigo,
            nome: m.nome,
            preco: precoRev,
            capa: urlPublica(m.capa_path),
          })
          btn.textContent = '✓ Adicionado'
          clearTimeout(timer)
          timer = setTimeout(() => { btn.textContent = 'Adicionar ao carrinho' }, 1500)
        }
        info.append(btn)
        card.append(link, info)
        grid.append(card)
      }
    }

    busca.addEventListener('input', renderProdutos)
    renderProdutos()
  }

  // O histórico depende da tabela criada pelo script SQL entregue junto ao projeto.
  historico.setAttribute('aria-busy', 'true')
  const { data: pedidos, error: erroPedidos } = await supabase
    .from('pedidos_revendedores')
    .select('id,itens,total,status,criado_em,modalidade_pagamento,pagamento_status,previsao_pagamento,forma_pagamento,status_entrega,tipo_entrega,previsao_entrega,codigo_rastreio')
    .eq('usuario_id', user.id)
    .order('criado_em', { ascending: false })
    .limit(30)

  historico.setAttribute('aria-busy', 'false')
  historico.innerHTML = ''
  if (erroPedidos) {
    console.warn('Histórico B2B indisponível:', erroPedidos)
    const aviso = document.createElement('p')
    aviso.className = 'muted'
    aviso.textContent = erroPedidos.code === '42P01' || erroPedidos.code === 'PGRST205'
      ? 'O histórico ainda precisa ser ativado no Supabase. Execute o arquivo sql/pedidos-revendedores.sql que acompanha este projeto.'
      : 'Não foi possível consultar o histórico agora. Verifique a configuração de acesso no Supabase.'
    historico.append(aviso)
  } else if (!pedidos.length) {
    historico.innerHTML = '<p class="muted">Você ainda não possui pedidos registrados. Seus pedidos enviados pelo carrinho aparecerão aqui.</p>'
  } else {
    for (const pedido of pedidos) {
      const item = document.createElement('article')
      item.className = 'b2b-order'
      const cab = document.createElement('div')
      cab.className = 'b2b-order-head'
      const id = document.createElement('strong')
      id.textContent = `Pedido #${String(pedido.id).slice(0, 8).toUpperCase()}`
      const status = document.createElement('span')
      status.className = `b2b-order-status status-${pedido.status || 'recebido'}`
      status.textContent = statusPedido(pedido.status)
      cab.append(id, status)
      const data = document.createElement('p')
      data.className = 'muted'
      data.textContent = dataBR(pedido.criado_em)
      const resumo = document.createElement('p')
      const itens = Array.isArray(pedido.itens) ? pedido.itens : []
      resumo.textContent = itens.map((i) => `${i.nome} × ${i.qtd}`).join(' · ') || 'Itens não disponíveis'
      const total = document.createElement('strong')
      total.className = 'b2b-order-total'
      total.textContent = pedido.total == null ? 'Total sob consulta' : fmtBRL(Number(pedido.total))
      const pagamento=document.createElement('div')
      pagamento.className='b2b-payment '+(pedido.pagamento_status==='pago'?'is-paid':'is-unpaid')
      const modo=pedido.modalidade_pagamento==='compra_adiantada'?'Compra adiantada':'Repasse'
      const venc=pedido.previsao_pagamento?new Date(pedido.previsao_pagamento+'T12:00:00').toLocaleDateString('pt-BR'):'Aguardando previsão do administrador'
      pagamento.textContent=(pedido.pagamento_status==='pago'?'PAGO':'PAGAMENTO PENDENTE')+' · '+modo+(pedido.forma_pagamento?' · '+pedido.forma_pagamento.toUpperCase():'')+' · Previsão: '+venc
      const entrega=document.createElement('p')
      entrega.className='b2b-delivery-info'
      const nomeEntrega=({aguardando:'Aguardando preparação',preparando:'Separando pedido',pronto:'Pronto para retirada',despachado:'Despachado / saiu para entrega',entregue:'Entregue'}[pedido.status_entrega]||'Aguardando atualização')
      entrega.textContent='Entrega: '+nomeEntrega+(pedido.tipo_entrega?' · '+pedido.tipo_entrega:'')+(pedido.previsao_entrega?' · Previsão: '+new Date(pedido.previsao_entrega+'T12:00:00').toLocaleDateString('pt-BR'):'')+(pedido.codigo_rastreio?' · Rastreio: '+pedido.codigo_rastreio:'')
      item.append(cab, data, resumo, total, pagamento, entrega)
      historico.append(item)
    }
  }
}

/* ---------- Página de cadastro (via link com token) ---------- */

export async function paginaRevendedorCadastro(token) {
  document.title = 'Definir senha · Área do revendedor · Ao Cubo³'
  montar(htmlCarregando('Validando o link de convite…', { tamanho: 180, classe: 'orb-loader-pagina' }), { largura: 'narrow' })

  const invalido = (texto) =>
    montar(cardEstado({
      eyebrow: 'ÁREA DO REVENDEDOR',
      titulo: 'Link inválido',
      texto,
      acoes: '<a href="#/revendedor" class="btn">Ir para login</a>',
    }))

  if (!token) return invalido('Este link está incompleto ou expirou.')

  const { data: rev, error } = await supabase
    .rpc('revendedor_por_token', { p_token: token })
    .maybeSingle()

  if (error || !rev) return invalido('Este link não é mais válido. Solicite um novo ao administrador.')

  montar(`
    <section class="auth-card rev-login">
      <span class="eyebrow">ÁREA DO REVENDEDOR</span>
      <h1>Definir senha</h1>
      <p class="muted">Olá, <strong>${esc(rev.nome)}</strong>. Defina sua senha para acessar o catálogo de atacado.</p>

      <form id="f-cad-rev" class="form" novalidate>
        ${htmlCampo({
          id: 'rev-email', label: 'E-mail', type: 'email', value: rev.email || '',
          readonly: true, required: false, autocomplete: 'username',
        })}
        ${htmlCampo({
          id: 'rev-senha', label: 'Nova senha', senha: true, autocomplete: 'new-password',
          placeholder: 'Mínimo 6 caracteres', dica: 'Use pelo menos 6 caracteres.',
        })}
        ${htmlCampo({
          id: 'rev-senha2', label: 'Confirme a senha', senha: true, autocomplete: 'new-password',
          placeholder: 'Repita a senha',
        })}
        <button type="submit" class="btn">Criar conta e entrar</button>
        <p id="msg-cad" class="form-msg" role="alert" aria-live="assertive"></p>
      </form>
    </section>`)

  const form = document.querySelector('#f-cad-rev')
  const btn = form.querySelector('button[type="submit"]')
  const msg = form.querySelector('#msg-cad')
  const campoSenha = form.querySelector('#rev-senha')
  const campoSenha2 = form.querySelector('#rev-senha2')

  ligarMostrarSenha(form)

  form.onsubmit = async (e) => {
    e.preventDefault()
    if (btn.disabled) return

    const senha = campoSenha.value
    const senha2 = campoSenha2.value
    const { erros: errosLogicos } = validarCadastro({ senha, senha2 })
    const erros = mapearCampos(errosLogicos, { senha: 'rev-senha', senha2: 'rev-senha2' })
    aplicarErros(form, erros)
    if (Object.keys(erros).length) return focarPrimeiroInvalido(form, erros)

    msg.textContent = ''
    bloquearBotao(btn, true, 'Criando conta…')

    let data, error
    try {
      ({ data, error } = await supabase.auth.signUp({
        email: normalizarEmail(rev.email),
        password: senha,
        options: { emailRedirectTo: `${location.origin}${location.pathname}#/revendedor` },
      }))
    } catch (err) {
      error = err
    }

    if (error) {
      bloquearBotao(btn, false)
      msg.textContent = mapearErroAuth(error)
      return
    }

    // Com confirmação de e-mail ligada, o Supabase não dá erro para e-mail já existente:
    // devolve um usuário "falso" sem identities.
    if (data.user && data.user.identities?.length === 0) {
      bloquearBotao(btn, false)
      msg.textContent = 'Este e-mail já tem cadastro. Faça login.'
      return
    }

    if (data.session) {
      location.hash = '#/revendedor' // confirmação desligada → entra direto
      await paginaRevendedor()
      return
    }
    bloquearBotao(btn, false)
    msg.classList.add('ok')
    msg.textContent = 'Verifique seu e-mail para confirmar e depois faça login.'
  }
}
