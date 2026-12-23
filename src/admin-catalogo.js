// Catálogo do admin: paginado no banco, busca, filtros e controle de espaço no Storage.
import { supabase, BUCKET, urlPublica } from './supabase.js'
import { fmtBRL } from './carrinho.js'
import { htmlCarregando } from './orb.js'

const POR_PAGINA = 10
const LIMITE_BYTES = 1024 ** 3 // 1 GB (plano Free). Ajuste se mudar de plano.
const UMA_HORA = 60 * 60 * 1000

const FLAGS = [
  ['publico', 'Galeria'],
  ['destaque', 'Destaque'],
  ['mais_vendido', 'Mais vendido'],
  ['disponivel', 'Loja'],
  ['somente_admin', 'Somente Admin'],
]

export const fmtTamanho = (b) => {
  if (b >= 1024 ** 3) return `${(b / 1024 ** 3).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} GB`
  if (b >= 1024 ** 2) return `${(b / 1024 ** 2).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`
  return `${Math.ceil(b / 1024)} KB`
}

export const htmlCatalogoAdmin = () => `
  <div class="cat-storage" id="cat-storage" aria-live="polite"></div>
  <div class="cat-filtros">
    <select id="cat-filtro" aria-label="Filtrar modelos">
      <option value="">Todos os modelos</option>
      ${FLAGS.map(([c, t]) => `<option value="${c}">${t}</option>`).join('')}
      <option value="sem_preco">Sem preço</option>
      <option value="sem_capa">Sem capa</option>
    </select>
    <select id="cat-ordem" aria-label="Ordenar modelos">
      <option value="recentes">Mais recentes</option>
      <option value="antigos">Mais antigos</option>
      <option value="nome">Nome (A–Z)</option>
    </select>
    <span id="cat-total" class="cat-total" aria-live="polite"></span>
  </div>
  <div id="lista"></div>
  <nav class="cat-paginas" id="cat-paginas" aria-label="Páginas do catálogo"></nav>`

const el = (tag, classe = '', texto = '') => {
  const e = document.createElement(tag)
  if (classe) e.className = classe
  if (texto) e.textContent = texto
  return e
}

const botao = (texto, fn, { classe = '', aria = '' } = {}) => {
  const b = el('button', `cat-btn ${classe}`.trim(), texto)
  b.type = 'button'
  if (aria) b.setAttribute('aria-label', aria)
  b.onclick = fn
  return b
}

/* ---------- Storage ---------- */

// Lista todos os arquivos de uma pasta do bucket (a API devolve em blocos)
async function listarPasta(pasta) {
  const todos = []
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await supabase.storage.from(BUCKET).list(pasta, { limit: 1000, offset })
    if (error) throw error
    for (const f of data) {
      if (!f.id) continue // pasta
      todos.push({
        path: pasta ? `${pasta}/${f.name}` : f.name,
        bytes: f.metadata?.size || 0,
        criado: Date.parse(f.created_at) || Date.now(),
      })
    }
    if (data.length < 1000) return todos
  }
}

async function caminhosEmUso() {
  const usados = new Set()
  for (let de = 0; ; de += 1000) {
    const { data, error } = await supabase
      .from('modelos').select('arquivo_path,capa_path').order('id').range(de, de + 999)
    if (error) throw error
    for (const m of data) {
      if (m.arquivo_path) usados.add(m.arquivo_path)
      if (m.capa_path) usados.add(m.capa_path)
    }
    if (data.length < 1000) return usados
  }
}

/* ---------- Catálogo ---------- */

export function initCatalogoAdmin({ capaDoModelo, enviarCapa, paraWebp, paraNumero, linkDe, aoMudar }) {
  const lista = document.querySelector('#lista')
  const busca = document.querySelector('#admin-busca-modelo')
  const filtro = document.querySelector('#cat-filtro')
  const ordem = document.querySelector('#cat-ordem')
  const paginas = document.querySelector('#cat-paginas')
  const total = document.querySelector('#cat-total')
  const caixaStorage = document.querySelector('#cat-storage')

  let pagina = 1
  let pedido = 0 // descarta respostas antigas quando a busca muda rápido
  let tamanhos = new Map()
  const abertos = new Set()
  const tarefasCapas = new Map()

  async function medirStorage() {
    try {
      const [raiz, capas, usados] = await Promise.all([listarPasta(''), listarPasta('capas'), caminhosEmUso()])
      const arquivos = [...raiz, ...capas]
      // Sem política de SELECT no Storage a lista vem vazia, sem erro
      if (!arquivos.length && usados.size) throw new Error('Sem permissão para listar o bucket')

      tamanhos = new Map(arquivos.map((f) => [f.path, f.bytes]))
      const usado = arquivos.reduce((s, f) => s + f.bytes, 0)
      // Só o que o portal cria, sem registro no banco e com mais de 1h (evita upload em andamento)
      const orfaos = arquivos.filter((f) =>
        !usados.has(f.path) &&
        /^(capas\/[^/]+\.webp|[^/]+\.(stl|obj|3mf|glb))$/i.test(f.path) &&
        Date.now() - f.criado > UMA_HORA)
      desenharStorage(usado, orfaos)
    } catch (err) {
      console.warn('Uso do Storage indisponível:', err)
      caixaStorage.textContent = 'Uso do Storage indisponível. Verifique a política de leitura do bucket no Supabase.'
    }
  }

  function desenharStorage(usado, orfaos) {
    const pct = Math.min(100, (usado / LIMITE_BYTES) * 100)
    caixaStorage.innerHTML = ''
    const texto = el('div', 'cat-storage-texto')
    texto.append(
      el('strong', '', `Armazenamento: ${fmtTamanho(usado)} de ${fmtTamanho(LIMITE_BYTES)}`),
      el('span', '', `${Math.round(pct)}%`),
    )
    const barra = el('div', `cat-barra${pct >= 80 ? ' alerta' : ''}`)
    const cheio = el('span')
    cheio.style.width = `${pct}%`
    barra.append(cheio)
    caixaStorage.append(texto, barra)

    if (!orfaos.length) return
    const bytes = orfaos.reduce((s, f) => s + f.bytes, 0)
    const limpar = botao(`Limpar ${orfaos.length} arquivo(s) sem uso (${fmtTamanho(bytes)})`, async () => {
      if (!confirm(`Apagar definitivamente ${orfaos.length} arquivo(s) que nenhum modelo usa?\n\n${orfaos.slice(0, 10).map((f) => f.path).join('\n')}${orfaos.length > 10 ? '\n…' : ''}`)) return
      limpar.disabled = true
      try {
        const usados = await caminhosEmUso() // confere de novo antes de apagar
        const apagar = orfaos.map((f) => f.path).filter((p) => !usados.has(p))
        for (let i = 0; i < apagar.length; i += 100) {
          const { error } = await supabase.storage.from(BUCKET).remove(apagar.slice(i, i + 100))
          if (error) throw error
        }
      } catch (err) {
        alert('Erro: ' + (err.message || err))
      }
      await medirStorage()
    })
    caixaStorage.append(limpar)
  }

  // Modelos antigos sem imagem recebem uma capa automaticamente, sem ação manual.
  async function gerarCapaAutomatica(m, thumb) {
    if (m.capa_path || tarefasCapas.has(m.id)) return tarefasCapas.get(m.id)
    const arquivoAtual = m.arquivo_path
    const tarefa = (async () => {
      let novaCapa
      try {
        thumb.textContent = 'Gerando capa automaticamente…'
        novaCapa = await enviarCapa(await capaDoModelo(urlPublica(arquivoAtual), m.formato))
        const { data, error } = await supabase
          .from('modelos')
          .update({ capa_path: novaCapa })
          .eq('id', m.id)
          .eq('arquivo_path', arquivoAtual)
          .is('capa_path', null)
          .select('id')
        if (error) throw error
        if (!data?.length) {
          await supabase.storage.from(BUCKET).remove([novaCapa])
          novaCapa = null
          return
        }
        m.capa_path = novaCapa
        const img = el('img')
        img.src = urlPublica(novaCapa)
        img.alt = ''
        img.loading = 'lazy'
        img.decoding = 'async'
        thumb.innerHTML = ''
        thumb.append(img)
        novaCapa = null // agora está vinculada ao registro
        medirStorage()
      } catch (err) {
        if (novaCapa) await supabase.storage.from(BUCKET).remove([novaCapa])
        console.warn(`Não foi possível gerar a capa de ${m.nome}:`, err)
        thumb.textContent = 'Capa indisponível'
      }
    })()
    tarefasCapas.set(m.id, tarefa)
    try { await tarefa } finally { tarefasCapas.delete(m.id) }
  }

  async function carregar() {
    const meu = ++pedido
    lista.setAttribute('aria-busy', 'true')
    lista.innerHTML = htmlCarregando('Carregando modelos…', { tamanho: 88, classe: 'orb-loader-lista' })

    let q = supabase.from('modelos').select('*', { count: 'exact' })
    const termo = busca.value.trim()
    if (termo) q = q.ilike('nome', `%${termo.replace(/[\\%_]/g, '\\$&')}%`)
    if (filtro.value === 'sem_preco') q = q.is('preco', null)
    else if (filtro.value === 'sem_capa') q = q.is('capa_path', null)
    else if (filtro.value) q = q.eq(filtro.value, true)
    q = ordem.value === 'nome'
      ? q.order('nome')
      : q.order('criado_em', { ascending: ordem.value === 'antigos' })

    const de = (pagina - 1) * POR_PAGINA
    const { data, error, count } = await q.order('id').range(de, de + POR_PAGINA - 1)
    if (meu !== pedido) return

    // A página deixou de existir (ex.: excluiu o último item dela)
    if (pagina > 1 && (error?.code === 'PGRST103' || (!error && !data.length))) {
      pagina -= 1
      return carregar()
    }

    lista.setAttribute('aria-busy', 'false')
    lista.innerHTML = ''
    paginas.innerHTML = ''
    total.textContent = ''

    if (error) {
      console.error(error)
      lista.append(el('p', 'muted', 'Erro ao listar: ' + error.message))
      return
    }
    if (!data.length) {
      lista.append(el('p', 'muted', termo || filtro.value ? 'Nenhum modelo encontrado.' : 'Nenhum modelo enviado ainda.'))
      return
    }

    total.textContent = `${count} modelo${count === 1 ? '' : 's'}`
    for (const m of data) lista.append(linha(m))

    const ultima = Math.ceil(count / POR_PAGINA)
    if (ultima > 1) {
      const ir = (n) => () => { pagina = n; carregar() }
      const anterior = botao('← Anterior', ir(pagina - 1))
      const proxima = botao('Próxima →', ir(pagina + 1))
      anterior.disabled = pagina <= 1
      proxima.disabled = pagina >= ultima
      paginas.append(anterior, el('span', '', `Página ${pagina} de ${ultima}`), proxima)
    }
  }

  const atualizarTudo = () => { carregar(); medirStorage(); aoMudar() }

  function linha(m) {
    const item = el('article', 'cat-item')
    const link = linkDe(m.id)

    const thumb = el('div', 'thumb')
    if (m.capa_path) {
      const img = el('img')
      img.src = urlPublica(m.capa_path)
      img.alt = ''
      img.loading = 'lazy'
      img.decoding = 'async'
      thumb.append(img)
    } else thumb.textContent = 'Gerando capa automaticamente…'

    const info = el('div', 'cat-info')
    const meta = [m.formato.toUpperCase(), m.preco != null ? fmtBRL(m.preco) : 'Sob consulta']
    if (m.preco_revenda != null) meta.push(`revenda ${fmtBRL(m.preco_revenda)}`)
    if (tamanhos.has(m.arquivo_path)) {
      meta.push(fmtTamanho(tamanhos.get(m.arquivo_path) + (tamanhos.get(m.capa_path) || 0)))
    }
    const selos = el('div', 'cat-selos')
    const desenharSelos = () => {
      selos.innerHTML = ''
      const ativos = FLAGS.filter(([c]) => m[c])
      for (const [c, t] of ativos) selos.append(el('span', `cat-selo ${c}`, t))
      if (!ativos.length) selos.append(el('span', 'cat-selo vazio', 'Não exibido'))
    }
    desenharSelos()
    info.append(el('strong', '', m.nome), el('small', '', meta.join(' · ')))

    const painel = el('div', 'cat-painel')
    painel.id = `cat-painel-${m.id}`
    painel.hidden = !abertos.has(m.id)

    const gerenciar = botao('Gerenciar', () => {
      painel.hidden = !painel.hidden
      painel.hidden ? abertos.delete(m.id) : abertos.add(m.id)
      gerenciar.setAttribute('aria-expanded', String(!painel.hidden))
    }, { classe: 'cat-gerenciar', aria: `Gerenciar ${m.nome}` })
    gerenciar.setAttribute('aria-expanded', String(!painel.hidden))
    gerenciar.setAttribute('aria-controls', painel.id)

    const marcadores = el('div', 'cat-grupo')
    for (const [coluna, texto] of FLAGS) {
      const l = el('label', 'check')
      const c = el('input')
      c.type = 'checkbox'
      c.checked = !!m[coluna]
      c.setAttribute('aria-label', `${texto} — ${m.nome}`)
      c.onchange = async () => {
        c.disabled = true
        const { error } = await supabase.from('modelos').update({ [coluna]: c.checked }).eq('id', m.id)
        c.disabled = false
        if (error) { alert('Erro: ' + error.message); c.checked = !c.checked; return }
        m[coluna] = c.checked
        desenharSelos()
        aoMudar()
        if (filtro.value === coluna) carregar()
      }
      l.append(c, ' ' + texto)
      marcadores.append(l)
    }

    // A capa manual pode ser substituída; a anterior só é removida após salvar a nova no banco.
    async function substituirCapa(btn, textoOcupado, criarImagem) {
      const texto = btn.textContent
      btn.disabled = true
      btn.textContent = textoOcupado
      let novaCapa
      try {
        const antiga = m.capa_path
        novaCapa = await enviarCapa(await criarImagem())
        const { data, error } = await supabase
          .from('modelos').update({ capa_path: novaCapa }).eq('id', m.id).select('id')
        if (error) throw error
        if (!data?.length) throw new Error('Não foi possível atualizar o modelo (sem permissão?).')
        m.capa_path = novaCapa
        novaCapa = null
        if (antiga) {
          const { data: removidos, error: erroArq } = await supabase.storage.from(BUCKET).remove([antiga])
          if (erroArq || !removidos?.length) {
            alert('Capa atualizada, mas a imagem antiga não foi apagada. Verifique a política de exclusão do Storage.')
          }
        }
        atualizarTudo()
      } catch (err) {
        if (novaCapa) await supabase.storage.from(BUCKET).remove([novaCapa])
        alert('Erro: ' + (err.message || err))
        btn.disabled = false
        btn.textContent = texto
      }
    }

    const trocarCapa = botao('Trocar capa', () => {
      const entrada = el('input')
      entrada.type = 'file'
      entrada.accept = 'image/*'
      entrada.onchange = () => {
        const arquivo = entrada.files[0]
        if (arquivo) substituirCapa(trocarCapa, 'Enviando…', () => paraWebp(arquivo))
      }
      entrada.click()
    }, { aria: `Trocar a capa de ${m.nome}` })

    const renomear = botao('Renomear', async () => {
      const nome = prompt('Novo nome do modelo:', m.nome)
      if (nome === null) return
      const novoNome = nome.trim()
      if (!novoNome) return alert('O nome não pode ficar vazio.')
      if (novoNome === m.nome) return
      renomear.disabled = true
      try {
        const { data, error } = await supabase
          .from('modelos').update({ nome: novoNome }).eq('id', m.id).select('id')
        if (error) throw error
        if (!data?.length) throw new Error('Não foi possível renomear o modelo (sem permissão?).')
        m.nome = novoNome
        atualizarTudo()
      } catch (err) {
        alert('Erro ao renomear: ' + (err.message || err))
      } finally {
        renomear.disabled = false
      }
    })

    const trocarArquivo = botao('Trocar arquivo 3D', () => {
      const entrada = el('input')
      entrada.type = 'file'
      entrada.accept = '.stl,.obj,.3mf,.glb'
      entrada.onchange = async () => {
        const arquivo = entrada.files[0]
        if (!arquivo) return
        const formato = arquivo.name.split('.').pop().toLowerCase()
        if (!['stl', 'obj', '3mf', 'glb'].includes(formato)) {
          alert('Formato não suportado. Use STL, OBJ, 3MF ou GLB.')
          return
        }
        trocarArquivo.disabled = true
        const texto = trocarArquivo.textContent
        trocarArquivo.textContent = 'Atualizando…'
        let novoArquivo
        let novaCapa
        try {
          // Aguarda uma eventual geração automática para não disputar a capa do mesmo modelo.
          await tarefasCapas.get(m.id)
          const arquivoAntigo = m.arquivo_path
          const capaAntiga = m.capa_path
          novoArquivo = `${crypto.randomUUID()}.${formato}`
          const upload = await supabase.storage.from(BUCKET).upload(novoArquivo, arquivo, { cacheControl: '31536000' })
          if (upload.error) throw upload.error

          const atualizacao = { arquivo_path: novoArquivo, formato }
          // Se não há imagem cadastrada, cria a capa a partir do arquivo recém-enviado.
          if (!capaAntiga) {
            const objUrl = URL.createObjectURL(arquivo)
            try { novaCapa = await enviarCapa(await capaDoModelo(objUrl, formato)) }
            finally { URL.revokeObjectURL(objUrl) }
            atualizacao.capa_path = novaCapa
          }

          const { data, error } = await supabase
            .from('modelos').update(atualizacao).eq('id', m.id).select('id')
          if (error) throw error
          if (!data?.length) throw new Error('Não foi possível atualizar o registro do modelo (sem permissão?).')

          // O mesmo registro foi atualizado; agora remove os objetos que deixaram de ser usados.
          m.arquivo_path = novoArquivo
          m.formato = formato
          if (novaCapa) m.capa_path = novaCapa
          novoArquivo = null
          novaCapa = null
          const antigos = [arquivoAntigo].filter(Boolean)
          if (antigos.length) {
            const { data: removidos, error: erroArq } = await supabase.storage.from(BUCKET).remove(antigos)
            if (erroArq || removidos?.length !== antigos.length) {
              alert('Arquivo atualizado, mas não foi possível confirmar a remoção de todos os arquivos antigos. Verifique a política de exclusão do Storage.')
            }
          }
          atualizarTudo()
        } catch (err) {
          const lixo = [novoArquivo, novaCapa].filter(Boolean)
          if (lixo.length) await supabase.storage.from(BUCKET).remove(lixo)
          alert('Erro ao trocar arquivo: ' + (err.message || err))
        } finally {
          trocarArquivo.disabled = false
          trocarArquivo.textContent = texto
        }
      }
      entrada.click()
    })

    const precos = botao('Preços', async () => {
      const p = prompt('Preço em R$ (vazio = Sob consulta):', m.preco ?? '')
      if (p === null) return
      const r = prompt('Preço de revenda em R$ (vazio = usar o desconto % do revendedor):', m.preco_revenda ?? '')
      if (r === null) return
      const preco = paraNumero(p)
      const preco_revenda = paraNumero(r)
      if (Number.isNaN(preco) || Number.isNaN(preco_revenda)) return alert('Valor inválido.')
      const { error } = await supabase.from('modelos').update({ preco, preco_revenda }).eq('id', m.id)
      if (error) return alert('Erro: ' + error.message)
      carregar()
    })

    const excluir = botao('Excluir', async () => {
      if (!confirm(`Excluir o modelo "${m.nome}" e os arquivos dele?`)) return
      // Apaga primeiro o registro; só remove os arquivos se isso realmente funcionou
      const { data: apagados, error } = await supabase.from('modelos').delete().eq('id', m.id).select('id')
      if (error) return alert('Erro: ' + error.message)
      if (!apagados?.length) return alert('Não foi possível excluir (sem permissão?).')
      const { error: erroArq } = await supabase.storage.from(BUCKET)
        .remove([m.arquivo_path, m.capa_path].filter(Boolean))
      if (erroArq) alert('Modelo excluído, mas os arquivos ficaram no Storage. Use "Limpar arquivos sem uso" mais tarde.')
      abertos.delete(m.id)
      atualizarTudo()
    }, { classe: 'perigo' })

    const acoes = el('div', 'cat-grupo')
    acoes.append(
      renomear,
      trocarArquivo,
      precos,
      trocarCapa,
      botao('Abrir', () => window.open(link, '_blank')),
      botao('Copiar link', async () => { await navigator.clipboard.writeText(link); alert('Link copiado!') }),
      excluir,
    )
    painel.append(marcadores, acoes)

    item.append(thumb, info, selos, gerenciar, painel)
    if (!m.capa_path) gerarCapaAutomatica(m, thumb)
    return item
  }

  let espera
  const reiniciar = () => { pagina = 1; carregar() }
  busca.addEventListener('input', () => { clearTimeout(espera); espera = setTimeout(reiniciar, 300) })
  filtro.addEventListener('change', reiniciar)
  ordem.addEventListener('change', reiniciar)

  medirStorage().then(carregar) // mede antes para mostrar o tamanho de cada modelo

  return { recarregar: () => { pagina = 1; medirStorage().then(carregar) } }
}
