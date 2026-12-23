// Cores por peça dos projetos 3MF do OrcaSlicer / Bambu Studio.
// O leitor do Three.js ignora os arquivos de configuração onde elas ficam.
// Não trata pintura na superfície (atributo paint_color).
import { Color, MeshStandardMaterial } from 'three'
import { unzipSync, strFromU8 } from 'three/examples/jsm/libs/fflate.module.js'

const PROJETO = 'Metadata/project_settings.config'
const PECAS = 'Metadata/model_settings.config'
const PRINCIPAL = '3D/3dmodel.model'

const xml = (bytes) => new DOMParser().parseFromString(strFromU8(bytes), 'application/xml')
const tags = (no, nome) => [...no.getElementsByTagName(nome)]

// Valor de <metadata key="..."> filho direto (sem pegar o das peças internas)
const meta = (no, chave) =>
  [...no.children].find((c) => c.tagName === 'metadata' && c.getAttribute('key') === chave)?.getAttribute('value')

/** Aplica as cores ao grupo devolvido pelo ThreeMFLoader. Devolve false se o arquivo não as tiver. */
export function aplicarCores3mf(grupo, buffer) {
  try {
    const zip = unzipSync(new Uint8Array(buffer), {
      filter: (f) => f.name === PROJETO || f.name === PECAS || f.name === PRINCIPAL,
    })
    if (!zip[PROJETO] || !zip[PECAS] || !zip[PRINCIPAL]) return false

    const cores = JSON.parse(strFromU8(zip[PROJETO])).filament_colour || []
    if (!cores.length) return false

    const config = new Map(tags(xml(zip[PECAS]), 'object').map((o) => [o.getAttribute('id'), {
      extrusor: meta(o, 'extruder'),
      pecas: new Map(tags(o, 'part').map((p) => [p.getAttribute('id'), {
        extrusor: meta(p, 'extruder'),
        tipo: p.getAttribute('subtype'),
      }])),
    }]))

    const principal = xml(zip[PRINCIPAL])
    const objetos = new Map(tags(principal, 'object').map((o) => [o.getAttribute('id'), o]))
    const materiais = new Map()
    let aplicou = false

    const material = (extrusor) => {
      const hex = cores[(Number(extrusor) || 1) - 1] || cores[0]
      if (!materiais.has(hex)) {
        materiais.set(hex, new MeshStandardMaterial({
          color: new Color(hex.slice(0, 7)), roughness: 0.6, metalness: 0.05,
          flatShading: true, // as malhas 3MF vêm sem normais
        }))
      }
      return materiais.get(hex)
    }
    const pintar = (no, extrusor) => no?.traverse((c) => {
      if (!c.isMesh) return
      c.material = material(extrusor)
      aplicou = true
    })

    // O Three.js mantém a ordem: filhos do grupo = itens de <build>, netos = <component>
    tags(principal, 'item').forEach((item, i) => {
      const id = item.getAttribute('objectid')
      const no = grupo.children[i]
      const cfg = config.get(id)
      if (!no || !cfg) return
      const componentes = objetos.get(id) ? tags(objetos.get(id), 'component') : []
      if (!componentes.length) return pintar(no, cfg.extrusor)
      componentes.forEach((comp, j) => {
        const peca = cfg.pecas.get(comp.getAttribute('objectid'))
        const filho = no.children[j]
        // Modificadores, peças negativas e bloqueios de suporte não são impressos
        if (filho && peca?.tipo && peca.tipo !== 'normal_part') filho.visible = false
        else pintar(filho, peca?.extrusor ?? cfg.extrusor)
      })
    })
    return aplicou
  } catch (erro) {
    console.warn('Não foi possível ler as cores do 3MF:', erro)
    return false
  }
}
