import { supabase } from './supabase.js'
import { htmlCarregando } from './orb.js'

const linkCadastro = (token) =>
  `${location.origin}${location.pathname}#/revendedor/cadastro?token=${token}`

const botao = (txt, fn) => {
  const b = document.createElement('button')
  b.className = 'btn small'
  b.textContent = txt
  b.onclick = fn
  return b
}

export function htmlSecaoRevendedores() {
  return `
    <h2>Revendedores</h2>
    <form id="f-rev-novo" class="form">
        <div class="campo" data-campo="nome-rev">
          <label for="rev-nome">Nome da empresa</label>
          <input id="rev-nome" placeholder="Ex.: Impressões Araguatins" required autocomplete="off" aria-describedby="rev-msg">
        </div>
        <div class="campo" data-campo="email-rev">
          <label for="rev-cad-email">E-mail do revendedor</label>
          <input id="rev-cad-email" type="email" placeholder="revendedor@email.com" required autocomplete="off" inputmode="email">
        </div>
        <div class="campo" data-campo="desconto-rev">
          <label for="rev-desconto">Desconto % (aplicado quando não houver preço revenda)</label>
          <input id="rev-desconto" type="number" step="0.01" min="0" max="100" inputmode="decimal" value="20">
        </div>
        <button type="submit" class="btn">Criar revendedor e gerar link</button>
        <p id="rev-msg" class="form-msg neutro" role="status" aria-live="polite"></p>
    </form>
    <div id="rev-lista"></div>`
}

export function initSecaoRevendedores() {
  const form = document.querySelector('#f-rev-novo')
  if (!form) return

  form.onsubmit = async (e) => {
    e.preventDefault()
    const msg = document.querySelector('#rev-msg')
    const btn = form.querySelector('button[type="submit"]')
    const nome = document.querySelector('#rev-nome').value.trim()
    const email = document.querySelector('#rev-cad-email').value.trim().toLowerCase()
    const desconto = Number(String(document.querySelector('#rev-desconto').value).replace(',', '.')) || 0
    if (!nome) { msg.textContent = 'Informe o nome da empresa.'; document.querySelector('#rev-nome').focus(); return }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      msg.textContent = 'Informe um e-mail válido.'
      document.querySelector('#rev-cad-email').focus()
      return
    }
    if (desconto < 0 || desconto > 100) {
      msg.textContent = 'O desconto deve ficar entre 0 e 100%.'
      document.querySelector('#rev-desconto').focus()
      return
    }

    msg.textContent = 'Criando…'
    btn.disabled = true

    const token = crypto.randomUUID()
    const { error } = await supabase.from('revendedores').insert({
      nome, email, desconto, invite_token: token, ativo: true,
    })
    btn.disabled = false

    if (error) {
      msg.textContent =
        error.code === '23505' || error.message.toLowerCase().includes('duplicate')
          ? 'Este e-mail já está cadastrado como revendedor.'
          : 'Erro: ' + error.message
      return
    }

    msg.textContent = 'Revendedor criado! Link de cadastro:'
    const code = document.createElement('code')
    code.className = 'codebox'
    code.textContent = linkCadastro(token)
    msg.append(code)

    form.reset()
    document.querySelector('#rev-desconto').value = 20
    listar()
  }

  listar()
}

async function listar() {
  const lista = document.querySelector('#rev-lista')
  if (!lista) return
  lista.setAttribute('aria-busy', 'true')
  lista.innerHTML = htmlCarregando('Carregando revendedores…', { tamanho: 72, classe: 'orb-loader-lista' })

  const { data, error } = await supabase
    .from('revendedores')
    .select('*')
    .order('criado_em', { ascending: false })

  lista.setAttribute('aria-busy', 'false')

  if (error) {
    lista.innerHTML = ''
    const p = document.createElement('p')
    p.className = 'muted'
    p.textContent = 'Erro: ' + error.message
    lista.append(p)
    return
  }
  if (!data.length) {
    lista.innerHTML = '<p class="muted">Nenhum revendedor cadastrado.</p>'
    return
  }

  lista.innerHTML = ''
  for (const r of data) {
    const row = document.createElement('div')
    row.className = 'row'

    const nome = document.createElement('strong')
    nome.textContent = `${r.nome} · ${r.desconto}%`

    const emailEl = document.createElement('span')
    emailEl.className = 'muted rev-email'
    emailEl.textContent = r.email

    const ativo = document.createElement('label')
    ativo.className = 'check'
    const cb = document.createElement('input')
    cb.type = 'checkbox'
    cb.checked = !!r.ativo
    cb.onchange = async () => {
      const { error } = await supabase.from('revendedores').update({ ativo: cb.checked }).eq('id', r.id)
      if (error) { alert('Erro: ' + error.message); cb.checked = !cb.checked }
    }
    ativo.append(cb, ' Ativo')

    row.append(nome, emailEl, ativo)

    if (r.invite_token) {
      const link = linkCadastro(r.invite_token)

      const copiar = botao('Copiar link', async () => {
        await navigator.clipboard.writeText(link)
        copiar.textContent = '✓ Copiado'
        setTimeout(() => (copiar.textContent = 'Copiar link'), 1500)
      })

      const zap = botao('WhatsApp', () => {
        const texto = `Olá, ${r.nome}! Aqui está o link para você criar sua senha e acessar o catálogo de atacado da Ao Cubo³:\n\n${link}`
        window.open('https://wa.me/?text=' + encodeURIComponent(texto), '_blank')
      })

      row.append(copiar, zap)
    } else {
      const badge = document.createElement('span')
      badge.className = 'badge-ok'
      badge.textContent = '✓ cadastrado'
      row.append(badge)
    }

    row.append(
      botao('Desconto', async () => {
        const v = prompt(`Novo desconto (%) para ${r.nome}:`, r.desconto)
        if (v === null) return
        const n = Number(String(v).replace(',', '.'))
        if (!Number.isFinite(n) || n < 0 || n > 100) return alert('Digite um valor entre 0 e 100.')
        const { error } = await supabase.from('revendedores').update({ desconto: n }).eq('id', r.id)
        if (error) return alert('Erro: ' + error.message)
        listar()
      }),
      botao('Excluir', async () => {
        if (!confirm(`Excluir revendedor "${r.nome}"?`)) return
        const { error } = await supabase.from('revendedores').delete().eq('id', r.id)
        if (error) return alert('Erro: ' + error.message)
        listar()
      })
    )

    lista.append(row)
  }
}
