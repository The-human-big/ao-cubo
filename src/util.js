// Escapa texto antes de colocar em innerHTML (evita XSS)
export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ))

/* ---------- Validação de formulários (funções puras, testáveis) ---------- */

export const normalizarEmail = (valor) => String(valor ?? '').trim().toLowerCase()

// Validação pragmática: algo@dominio.tld, sem espaços
const RE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export function ehEmailValido(valor) {
  return RE_EMAIL.test(normalizarEmail(valor))
}

// Retorna { erros: { campo: mensagem }, primeiroCampo: 'campo' | null }
export function validarLogin({ email, senha }) {
  const erros = {}
  const mail = normalizarEmail(email)

  if (!mail) erros.email = 'Informe seu e-mail.'
  else if (!ehEmailValido(mail)) erros.email = 'Digite um e-mail válido.'

  if (!String(senha ?? '')) erros.senha = 'Informe sua senha.'

  return { erros, primeiroCampo: Object.keys(erros)[0] || null }
}

export function validarCadastro({ senha, senha2 }) {
  const erros = {}
  const s = String(senha ?? '')

  if (!s) erros.senha = 'Crie uma senha.'
  else if (s.length < 6) erros.senha = 'A senha precisa ter pelo menos 6 caracteres.'

  if (!String(senha2 ?? '')) erros.senha2 = 'Confirme a senha.'
  else if (senha2 !== s) erros.senha2 = 'As senhas não coincidem.'

  return { erros, primeiroCampo: Object.keys(erros)[0] || null }
}

export function validarReset({ senha, senha2 }) {
  return validarCadastro({ senha, senha2 })
}

// Os validadores devolvem chaves lógicas (email, senha, senha2); cada tela usa ids próprios.
// Mantém a ordem original das chaves (o primeiro erro continua sendo o primeiro campo).
export const mapearCampos = (erros, mapa) =>
  Object.fromEntries(Object.entries(erros || {}).map(([campo, texto]) => [mapa?.[campo] || campo, texto]))

// Traduz erros do Supabase Auth para mensagens claras sem revelar
// se um e-mail existe (exceto quando o próprio fluxo pede, ex.: cadastro).
// Preço de revenda: usa preco_revenda se existir; senão aplica o desconto % do revendedor
export function precoRevenda(produto, desconto = 0) {
  const p = produto || {}
  // Preço fixo definido pelo administrador tem prioridade, inclusive R$ 0,00.
  if (p.preco_revenda !== null && p.preco_revenda !== undefined && p.preco_revenda !== '') {
    const fixo = Number(p.preco_revenda)
    return Number.isFinite(fixo) ? fixo : null
  }
  if (p.preco == null || p.preco === '') return null

  // Aceita tanto o percentual numérico quanto o objeto do revendedor.
  const percentual = typeof desconto === 'object'
    ? Number(desconto?.desconto)
    : Number(desconto)
  const descontoAplicado = Number.isFinite(percentual) ? percentual : 0
  const fator = 1 - descontoAplicado / 100
  return Math.round(Number(p.preco) * fator * 100) / 100
}

export function mapearErroAuth(error) {
  const status = error?.status
  const code = String(error?.code || '').toLowerCase()
  const msg = String(error?.message || '').toLowerCase()

  if (status === 429 || code.includes('rate_limit') || msg.includes('rate limit') || msg.includes('too many')) {
    return 'Muitas tentativas. Aguarde alguns minutos e tente novamente.'
  }
  if (code === 'email_not_confirmed' || msg.includes('email not confirmed')) {
    return 'Confirme seu e-mail antes de entrar. Verifique sua caixa de entrada.'
  }
  if (code === 'invalid_credentials' || msg.includes('invalid login credentials')) {
    return 'E-mail ou senha incorretos.'
  }
  if (code === 'user_already_exists' || code === 'email_exists' || msg.includes('already registered') || msg.includes('already been registered')) {
    return 'Este e-mail já tem cadastro. Faça login.'
  }
  if (code === 'weak_password' || msg.includes('password should be at least')) {
    return 'A senha é muito fraca. Use pelo menos 6 caracteres.'
  }
  if (msg.includes('failed to fetch') || msg.includes('networkerror') || msg.includes('network request failed') || code === 'network_error') {
    return 'Não foi possível conectar. Verifique sua internet e tente novamente.'
  }
  return 'Não foi possível concluir agora. Tente novamente.'
}
