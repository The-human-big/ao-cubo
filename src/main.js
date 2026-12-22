import './style.css'
import { initPortal, carregarGaleria } from './portal.js'
import { CONTATO } from './config.js'
import { ICONES } from './icones.js'
import { ligarContador } from './carrinho.js'
import { botaoCarrinho } from './topo.js'

const ano = new Date().getFullYear()

// Skip-link (o link fica no index.html e permanece entre as trocas de página)
document.addEventListener('click', (e) => {
  const skip = e.target.closest?.('.skip-link')
  if (!skip) return
  const main = document.querySelector('#conteudo')
  if (!main) return
  e.preventDefault()
  main.focus({ preventScroll: true })
  main.scrollIntoView({ block: 'start' })
})

function renderHome() {
  document.title = 'Ao Cubo³ | Portal 3D'
  document.querySelector('#app').innerHTML = `
  <header class="header">
    <a href="#" class="logo" aria-label="Ao Cubo³ — início">
      <img src="/logo-horizontal.png" alt="" class="logo-img" width="980" height="229">
    </a>

    <nav class="navigation" aria-label="Navegação principal">
      <a href="#inicio">Início</a>
      <a href="#projetos">Projetos</a>
      <a href="#sobre">Sobre</a>
      <a href="#modelos">Visualizar modelos</a>
      <a href="#vendidos">Mais vendidos</a>
      <a href="#contato">Contato</a>
      <a href="#/loja">Loja</a>
    </nav>
    <div class="header-actions">
      <a href="#/revendedor" class="reseller-link" aria-label="Acessar área do revendedor">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 21a8 8 0 0 0-16 0"/><circle cx="12" cy="8" r="4"/></svg>
        <span>Revendedor</span>
      </a>
      ${botaoCarrinho()}
      <a href="#projetos" class="header-button">Explorar projetos</a>
    </div>
  </header>

  <main id="conteudo" tabindex="-1">
    <section class="hero" id="inicio">
      <div class="hero-content">
        <span class="eyebrow">
          <span class="status-dot"></span>
          PORTAL DE VISUALIZAÇÃO 3D
        </span>

        <h1>
          Sua ideia.<br>
          Nossa tecnologia.<br>
          <span>Em três dimensões.</span>
        </h1>
        <p>
          Explore projetos, visualize cada detalhe e descubra
          novas possibilidades com a tecnologia de impressão 3D
          da Ao Cubo³.
        </p>

        <a href="#projetos" class="primary-button">
          Explorar projetos
          <span>↗</span>
        </a>

        <div class="hero-info">
          <span>MODELAGEM 3D</span>
          <span>IMPRESSÃO 3D</span>
          <span>MANUFATURA ADITIVA</span>
        </div>
      </div>

      <div class="hero-visual">
        <div class="cube-scene">
          <div class="cube">
            <div class="cube-face front"></div>
            <div class="cube-face back"></div>
            <div class="cube-face right"></div>
            <div class="cube-face left"></div>
            <div class="cube-face top"></div>
            <div class="cube-face bottom"></div>
          </div>
        </div>
      </div>
    </section>

    <section class="projects" id="projetos">
      <div class="section-heading">
        <div>
          <span class="eyebrow">NOSSO UNIVERSO</span>
          <h2>Projetos em destaque<span>.</span></h2>
        </div>

        <span class="project-count">01 — EXPLORE</span>
      </div>

      <div class="empty-projects">
        <div id="galeria-destaque" class="galeria"></div>
        <p>Veja de perto o que fazemos.</p>
      </div>
    </section>

    <section class="about" id="sobre">
      <span class="eyebrow">AO CUBO³</span>
      <h2>
        Da ideia à realidade.<br>
        <span>Camada por camada.</span>
      </h2>
      <p>
        Tecnologia, criatividade e fabricação digital
        para transformar ideias em objetos reais.
      </p>
    </section>

    <section class="model-viewer-section" id="modelos">
      <div class="section-header">
        <span class="eyebrow">EXPERIÊNCIA 3D</span>
        <h2>Explore nossos modelos</h2>
        <p>Gire, aproxime e explore cada detalhe dos projetos da Ao Cubo³.</p>
      </div>
      <div id="galeria" class="galeria"></div>
    </section>

    <section class="model-viewer-section" id="vendidos">
      <div class="section-header">
        <span class="eyebrow">FAVORITOS DOS CLIENTES</span>
        <h2>Mais vendidos</h2>
        <p>As peças que mais saem da nossa impressora.</p>
      </div>
      <div id="galeria-vendidos" class="galeria"></div>
    </section>

    <section class="contact-section" id="contato">
      <div class="section-header">
        <span class="eyebrow">CONTATO</span>
        <h2>Vamos imprimir sua ideia?</h2>
        <p>Fale com a gente e peça o seu orçamento.</p>
      </div>
      <div class="contact-grid">
        <a class="contact-card" target="_blank" rel="noopener"
           href="https://wa.me/${CONTATO.whatsapp}?text=${encodeURIComponent('Olá! Vim pelo site da Ao Cubo³ e gostaria de um orçamento.')}">
          <div class="contact-icon zap">${ICONES.whatsapp}</div>
          <div class="contact-text">
            <small>WHATSAPP</small>
            <strong>${CONTATO.whatsappExibido}</strong>
            <span>Resposta mais rápida</span>
          </div>
        </a>
        <a class="contact-card" href="mailto:${CONTATO.email}">
          <div class="contact-icon mail">${ICONES.email}</div>
          <div class="contact-text">
            <small>E-MAIL</small>
            <strong>${CONTATO.email.replace('@', '<wbr>@')}</strong>
            <span>Envie arquivos e detalhes do projeto</span>
          </div>
        </a>
        ${CONTATO.instagram ? `
        <a class="contact-card" target="_blank" rel="noopener"
           href="https://instagram.com/${CONTATO.instagram}">
          <div class="contact-icon insta">${ICONES.instagram}</div>
          <div class="contact-text">
            <small>INSTAGRAM</small>
            <strong>@${CONTATO.instagram}</strong>
            <span>Veja nossos trabalhos</span>
          </div>
        </a>` : ''}
        ${CONTATO.cidade ? `
        <div class="contact-card">
          <div class="contact-icon local">${ICONES.local}</div>
          <div class="contact-text">
            <small>LOCALIZAÇÃO</small>
            <strong>${CONTATO.cidade}</strong>
            <span>Atendimento e envios</span>
          </div>
        </div>` : ''}
      </div>
    </section>

    <a class="zap-float" target="_blank" rel="noopener" aria-label="Falar no WhatsApp"
       href="https://wa.me/${CONTATO.whatsapp}?text=${encodeURIComponent('Olá! Vim pelo site da Ao Cubo³.')}">
      ${ICONES.whatsapp}
    </a>
  </main>

  <footer class="footer">
    <a href="#" class="logo" aria-label="Ao Cubo³ — início">
      <img src="/logo.png" alt="" class="logo-img" width="760" height="424">
    </a>
    <span>© ${ano} Ao Cubo³. Todos os direitos reservados.</span>
    <a href="#/revendedor" class="footer-link">Área do revendedor</a>
    <span>TECNOLOGIA EM CADA CAMADA.</span>
  </footer>
`
}

// Primeiro decide a rota; a home só é desenhada quando não é uma página interna
// (evita o "flash" da home antes da loja/carrinho/modelo).
if (!initPortal()) {
  renderHome()

  const g = document.querySelector('#galeria')
  if (g) carregarGaleria(g, 'publico')

  const d = document.querySelector('#galeria-destaque')
  if (d) carregarGaleria(d, 'destaque', 'Novos projetos em breve.')

  const v = document.querySelector('#galeria-vendidos')
  if (v) carregarGaleria(v, 'mais_vendido', 'Em breve, os mais vendidos por aqui.')

  ligarContador()
}
