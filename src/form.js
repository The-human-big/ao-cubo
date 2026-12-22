import { esc } from './util.js'
import { ICONES } from './icones.js'

/* Componentes de formulário compartilhados (login revendedor, cadastro,
   redefinição de senha e login administrativo). */

export function htmlCampo({
  id, label, type = 'text', placeholder = '', autocomplete = '',
  inputmode = '', maxlength = '', value = '', senha = false,
  required = true, autofocus = false, dica = '', readonly = false,
}) {
  const tipo = senha ? 'password' : type
  const attrs = [
    `id="${id}"`,
    `name="${id}"`,
    `type="${tipo}"`,
    autocomplete ? `autocomplete="${autocomplete}"` : '',
    inputmode ? `inputmode="${inputmode}"` : '',
    maxlength ? `maxlength="${maxlength}"` : '',
    placeholder ? `placeholder="${esc(placeholder)}"` : '',
    value !== '' ? `value="${esc(value)}"` : '',
    required ? 'required' : '',
    autofocus ? 'autofocus' : '',
    readonly ? 'readonly' : '',
  ].filter(Boolean).join(' ')

  return `
    <div class="campo" data-campo="${id}">
      <label for="${id}">${esc(label)}</label>
      <div class="campo-controle${senha ? ' tem-botao' : ''}">
        <input ${attrs} aria-describedby="${id}-erro">
        ${senha ? `<button type="button" class="campo-toggle" data-toggle-senha aria-label="Mostrar senha" aria-pressed="false" title="Mostrar senha">${ICONES.olho}</button>` : ''}
      </div>
      ${dica ? `<small class="campo-dica">${esc(dica)}</small>` : ''}
      <p class="campo-erro" id="${id}-erro" aria-live="polite"></p>
    </div>`
}

export function ligarMostrarSenha(escopo) {
  escopo.querySelectorAll('[data-toggle-senha]').forEach((btn) => {
    if (btn.dataset.ligado) return
    btn.dataset.ligado = '1'
    const input = btn.closest('.campo')?.querySelector('input')
    if (!input) return
    btn.addEventListener('click', () => {
      const mostrar = input.type === 'password'
      input.type = mostrar ? 'text' : 'password'
      btn.setAttribute('aria-pressed', String(mostrar))
      btn.setAttribute('aria-label', mostrar ? 'Ocultar senha' : 'Mostrar senha')
      btn.title = mostrar ? 'Ocultar senha' : 'Mostrar senha'
      btn.innerHTML = mostrar ? ICONES.olhoFechado : ICONES.olho
      input.focus({ preventScroll: true })
    })
  })
}

export function aplicarErroCampo(escopo, id, mensagem) {
  const campo = escopo.querySelector(`[data-campo="${id}"]`)
  if (!campo) return
  const input = campo.querySelector('input, textarea, select')
  const erro = campo.querySelector('.campo-erro')
  const msg = mensagem || ''
  campo.classList.toggle('invalido', !!msg)
  if (input) input.setAttribute('aria-invalid', msg ? 'true' : 'false')
  if (erro) erro.textContent = msg
}

export function aplicarErros(escopo, erros = {}) {
  escopo.querySelectorAll('.campo[data-campo]').forEach((campo) => {
    const id = campo.dataset.campo
    aplicarErroCampo(escopo, id, erros[id] || '')
  })
}

export function focarPrimeiroInvalido(escopo, erros = {}) {
  const id = Object.keys(erros)[0]
  if (!id) return
  const alvo = escopo.querySelector(`#${CSS.escape(id)}`)
  alvo?.focus()
  const semMovimento = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  alvo?.scrollIntoView?.({ block: 'center', behavior: semMovimento ? 'auto' : 'smooth' })
}

// Validação inline no blur quando o campo já tem conteúdo
export function validarNoBlur(input, fn) {
  if (!input) return
  input.addEventListener('blur', () => {
    if (!input.value.trim() && input.required) return // vazio só acusa no submit
    const msg = fn(input.value)
    aplicarErroCampo(input.closest('form') || document, input.id, msg || '')
  })
}

export function bloquearBotao(btn, ocupado, textoOcupado) {
  if (!btn) return
  if (ocupado) {
    btn.dataset.texto = btn.textContent
    btn.disabled = true
    btn.classList.add('carregando')
    btn.setAttribute('aria-busy', 'true')
    if (textoOcupado) btn.textContent = textoOcupado
  } else {
    btn.disabled = false
    btn.classList.remove('carregando')
    btn.removeAttribute('aria-busy')
    if (btn.dataset.texto) {
      btn.textContent = btn.dataset.texto
      delete btn.dataset.texto
    }
  }
}
