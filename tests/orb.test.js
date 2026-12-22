import test from 'node:test'
import assert from 'node:assert/strict'
import { htmlOrb, htmlCarregando } from '../src/orb.js'

test('htmlOrb: SVG decorativo com tamanho e variável CSS', () => {
  const svg = htmlOrb(128)
  assert.match(svg, /^<svg class="orb"/)
  assert.match(svg, /data-orb-tamanho="128"/)
  assert.match(svg, /width="128" height="128" viewBox="0 0 128 128"/)
  assert.match(svg, /style="--orb-tamanho:128px"/)
  assert.match(svg, /fill="currentColor"/)
  assert.match(svg, /aria-hidden="true"/)
  assert.match(svg, /focusable="false"/)
})

test('htmlOrb: limita o tamanho à faixa suportada e aceita classe extra', () => {
  assert.match(htmlOrb(10), /data-orb-tamanho="24"/)
  assert.match(htmlOrb(999), /data-orb-tamanho="366"/)
  assert.match(htmlOrb(96, { classe: 'orb-visualizador' }), /class="orb orb-visualizador"/)
})

test('htmlCarregando: região viva com orb + texto escapado', () => {
  const html = htmlCarregando('Carregando <produtos> & afins…', { tamanho: 112, classe: 'orb-loader-lista' })
  assert.match(html, /class="orb-loader orb-loader-lista" role="status" aria-live="polite"/)
  assert.match(html, /<svg class="orb"/)
  assert.match(html, /<p class="orb-loader-txt">Carregando &lt;produtos&gt; &amp; afins…<\/p>/)
})
