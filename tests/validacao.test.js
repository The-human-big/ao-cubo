import test from 'node:test'
import assert from 'node:assert/strict'
import {
  ehEmailValido, normalizarEmail, validarLogin, validarCadastro, validarReset,
  mapearErroAuth, precoRevenda, mapearCampos,
} from '../src/util.js'

test('normalizarEmail: trim + minúsculas', () => {
  assert.equal(normalizarEmail('  Rev@Exemplo.COM '), 'rev@exemplo.com')
  assert.equal(normalizarEmail(null), '')
})

test('ehEmailValido: aceita e rejeita formatos', () => {
  assert.equal(ehEmailValido('revendedor@aocubo.com.br'), true)
  assert.equal(ehEmailValido('  REV@AOCUBO.COM  '), true)
  assert.equal(ehEmailValido('sem-arroba.com'), false)
  assert.equal(ehEmailValido('a@b'), false)
  assert.equal(ehEmailValido('a b@c.com'), false)
  assert.equal(ehEmailValido(''), false)
})

test('validarLogin: campos vazios', () => {
  const r = validarLogin({ email: '', senha: '' })
  assert.deepEqual(r.erros, {
    email: 'Informe seu e-mail.',
    senha: 'Informe sua senha.',
  })
  assert.equal(r.primeiroCampo, 'email')
})

test('validarLogin: e-mail inválido e senha vazia', () => {
  const r = validarLogin({ email: 'nao-e-email', senha: '' })
  assert.equal(r.erros.email, 'Digite um e-mail válido.')
  assert.equal(r.erros.senha, 'Informe sua senha.')
})

test('validarLogin: senha vazia com e-mail válido aponta senha como primeiro campo', () => {
  const r = validarLogin({ email: 'rev@aocubo.com', senha: '' })
  assert.equal(r.erros.email, undefined)
  assert.equal(r.erros.senha, 'Informe sua senha.')
  assert.equal(r.primeiroCampo, 'senha')
})

test('validarLogin: dados válidos não geram erros', () => {
  const r = validarLogin({ email: 'rev@aocubo.com', senha: '123456' })
  assert.deepEqual(r.erros, {})
  assert.equal(r.primeiroCampo, null)
})

test('validarCadastro: senha curta', () => {
  const r = validarCadastro({ senha: '123', senha2: '123' })
  assert.match(r.erros.senha, /pelo menos 6/)
  assert.equal(r.erros.senha2, undefined)
})

test('validarCadastro: senhas diferentes', () => {
  const r = validarCadastro({ senha: '123456', senha2: '654321' })
  assert.equal(r.erros.senha, undefined)
  assert.equal(r.erros.senha2, 'As senhas não coincidem.')
  assert.equal(r.primeiroCampo, 'senha2')
})

test('validarCadastro: campos vazios', () => {
  const r = validarCadastro({ senha: '', senha2: '' })
  assert.deepEqual(r.erros, {
    senha: 'Crie uma senha.',
    senha2: 'Confirme a senha.',
  })
})

test('mapearErroAuth: credenciais inválidas usam mensagem genérica', () => {
  assert.equal(
    mapearErroAuth({ code: 'invalid_credentials', message: 'Invalid login credentials' }),
    'E-mail ou senha incorretos.'
  )
})

test('mapearErroAuth: e-mail não confirmado', () => {
  assert.match(mapearErroAuth({ code: 'email_not_confirmed' }), /Confirme seu e-mail/)
})

test('mapearErroAuth: rate limit', () => {
  assert.match(mapearErroAuth({ status: 429, message: 'Too many requests' }), /Muitas tentativas/)
})

test('mapearErroAuth: falha de rede', () => {
  assert.match(mapearErroAuth({ message: 'Failed to fetch' }), /conectar/i)
})

test('mapearErroAuth: fallback não vaza detalhes', () => {
  assert.equal(mapearErroAuth({ message: 'Database error: secret stuff' }), 'Não foi possível concluir agora. Tente novamente.')
  assert.equal(mapearErroAuth(null), 'Não foi possível concluir agora. Tente novamente.')
})

test('validarReset: reaproveita as regras de senha do cadastro', () => {
  const r = validarReset({ senha: '123456', senha2: '123456' })
  assert.deepEqual(r.erros, {})
  assert.equal(validarReset({ senha: '123', senha2: '123' }).erros.senha, 'A senha precisa ter pelo menos 6 caracteres.')
})

test('mapearCampos: traduz chaves para ids e preserva a ordem (primeiro inválido)', () => {
  const erros = validarLogin({ email: '', senha: '' }).erros
  const mapeado = mapearCampos(erros, { email: 'rev-email', senha: 'rev-senha' })
  assert.deepEqual(Object.keys(mapeado), ['rev-email', 'rev-senha'])
  assert.equal(mapeado['rev-email'], 'Informe seu e-mail.')
  assert.equal(Object.keys(mapeado)[0], 'rev-email')
})

test('mapearCampos: chave sem mapa é mantida e entrada nula não quebra', () => {
  assert.deepEqual(mapearCampos({ outro: 'x' }, { email: 'rev-email' }), { outro: 'x' })
  assert.deepEqual(mapearCampos(null, { email: 'rev-email' }), {})
})

test('precoRevenda: usa preco_revenda quando existe', () => {
  assert.equal(precoRevenda({ preco: 100, preco_revenda: 70 }, 20), 70)
  assert.equal(precoRevenda({ preco: 100, preco_revenda: 0 }, 20), 0)
})

test('precoRevenda: aplica desconto percentual quando não há preço específico', () => {
  assert.equal(precoRevenda({ preco: 100, preco_revenda: null }, 20), 80)
  assert.equal(precoRevenda({ preco: 59.9, preco_revenda: null }, 15), 50.92)
  assert.equal(precoRevenda({ preco: 100 }, 0), 100)
})

test('precoRevenda: sob consulta permanece null', () => {
  assert.equal(precoRevenda({ preco: null, preco_revenda: null }, 20), null)
  assert.equal(precoRevenda({}, 20), null)
  assert.equal(precoRevenda(null, 20), null)
})
