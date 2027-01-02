// Regras sobre as vagas: busca, sugestões e filtros. Nada de tela nem de rede aqui, para dar para testar.
export type Nivel = 'endereco' | 'rua' | 'empresa' | 'bairro' | 'cidade'
export type Vaga = {
  id: string; fonte: string; titulo: string; cargo: string; area: string; empresa: string; cidade: string; bairro?: string; rua?: string
  lon: number; lat: number; nivel: Nivel; agencia?: boolean; url: string; data: string; modo: string; contrato: string; salario?: number[]; trecho: string
}
export type Dados = { atualizado: string; fontes: Record<string, number>; vagas: Vaga[] }
export type Termos = { termos: string[]; vagas: Record<string, number[]> }
export type Chip = { tipo: 'cargo' | 'texto' | 'empresa'; valor: string }
export type FiltrosVagas = {
  texto: string; chips: Chip[]; cidade: string | null; area: string | null; contrato: string | null; lugar: string | null
  dias: number; modo: string; parecidas: boolean; exato: boolean; semAgencia: boolean; comBanco: boolean
}
export const SEM_FILTRO: FiltrosVagas = { texto: '', chips: [], cidade: null, area: null, contrato: null, lugar: null, dias: 0, modo: '', parecidas: true, exato: false, semAgencia: false, comBanco: false }

export const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
const VAZIAS = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'em', 'a', 'o', 'para', 'com', 'no', 'na', 'vaga', 'vagas', 'emprego', 'trabalho'])

/** Palavras que nomeiam trabalhos parecidos: quem procura uma costuma aceitar as outras. */
const FAMILIAS = [
  'operador operacional operacao operacoes producao maquina maquinas industrial fabrica fabril',
  'auxiliar auxilio ajudante assistente apoio servente',
  'vendedor vendas venda comercial balconista representante promotor consultor executivo loja',
  'motorista motoboy entregador carreteiro caminhoneiro condutor caminhao entrega entregas',
  'limpeza higienizacao faxineiro faxineira faxina zelador servicos gerais camareira conservacao',
  'estoque estoquista almoxarife almoxarifado deposito logistica logistico expedicao conferente separador repositor empilhadeira armazem',
  'cozinha cozinheiro chapeiro cozinheira merendeira padeiro confeiteiro restaurante lancheria saladeira',
  'garcom garconete atendente bar barista copeiro cumim restaurante',
  'programador desenvolvedor desenvolvimento software sistemas developer dev programacao',
  'suporte ti informatica helpdesk infraestrutura tecnologia',
  'seguranca vigilante vigia porteiro portaria controlador',
  'recepcionista recepcao atendente atendimento secretaria telefonista',
  'telemarketing atendimento callcenter televendas relacionamento sac',
  'enfermeiro enfermagem cuidador hospital saude',
  'farmaceutico farmacia drogaria balconista',
  'mecanico manutencao eletricista eletromecanico mecanica eletrica eletrotecnico',
  'rh recrutamento recrutador pessoal gente',
  'caixa crediario crediarista',
  'administrativo administracao escritorio secretaria adm administrador',
  'pedreiro servente obra obras construcao carpinteiro pintor azulejista',
  'soldador solda metalurgico metalurgica torneiro usinagem cnc montador serralheiro',
  'professor docente educador instrutor pedagogo monitor tutor ensino',
  'contador contabil contabilidade fiscal financeiro tributario',
  'designer design marketing publicidade criacao social media',
  'costureira costura calcados modelista confeccao textil',
  'estagio estagiario aprendiz trainee jovem',
  'acougue acougueiro frigorifico desossador abate carnes',
  'jardineiro jardinagem rural agricola agro campo',
].map((f) => f.split(' '))

/** "operador", "operadora", "operadores" -> "oper"; "vendas" -> "vend". Nunca menos de 4 letras. */
export function raiz(p: string) {
  for (const f of ['adoras', 'adores', 'adora', 'ador', 'eiras', 'eiros', 'eira', 'eiro', 'ario', 'aria', 'ores', 'oras', 'ora', 'or', 'as', 'os', 'es', 'ar', 'a', 'o', 'e', 's'])
    if (p.endsWith(f) && p.length - f.length >= 4) return p.slice(0, -f.length)
  return p
}
const parentes = (p: string) => { const r = raiz(p); return [...new Set(FAMILIAS.filter((f) => f.some((x) => x === p || (r.length >= 4 && raiz(x) === r))).flat())].map(raiz) }

function distancia(a: string, b: string, max: number) {
  if (Math.abs(a.length - b.length) > max) return max + 1
  let ant = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const at = [i]
    for (let j = 1; j <= b.length; j++) at[j] = Math.min(ant[j]! + 1, at[j - 1]! + 1, ant[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1))
    ant = at
  }
  return ant[b.length]!
}

export type Indice = { vagas: Vaga[]; titulo: Map<string, string[]>; palavras: Map<string, number>; termos: Termos | null }
export function indexar(vagas: Vaga[], termos: Termos | null): Indice {
  const titulo = new Map<string, string[]>(), palavras = new Map<string, number>()
  for (const v of vagas) {
    const t = [...new Set(norm(`${v.titulo} ${v.cargo}`).split(' '))]
    titulo.set(v.id, t)
    for (const p of t) if (p.length > 3) palavras.set(p, (palavras.get(p) ?? 0) + 1)
  }
  return { vagas, titulo, palavras, termos }
}

export type Consulta = { palavras: { p: string; r: string; fam: string[]; desc: Set<number> }[]; corrigida: string }
/** Prepara o que foi digitado. Palavra que não existe em vaga nenhuma é trocada pela mais parecida ("opreador" -> "operador"). */
export function preparar(q: string, ix: Indice): Consulta | null {
  const ps = norm(q).split(' ').filter((p) => p && !VAZIAS.has(p))
  if (!ps.length) return null
  let mudou = false
  const palavras = ps.map((digitada) => {
    let p = digitada
    const existe = (x: string) => [...ix.palavras.keys()].some((t) => t.startsWith(x)) || parentes(x).length > 0 || !!ix.termos?.termos.some((t) => t.startsWith(raiz(x)))
    if (p.length >= 4 && !existe(p)) {
      const max = p.length > 6 ? 2 : 1
      let melhor = '', nota = Infinity
      for (const [t, n] of ix.palavras) { const d = distancia(p, t, max); if (d <= max && d - n / 1e5 < nota) { melhor = t; nota = d - n / 1e5 } }
      if (melhor) { p = melhor; mudou = true }
    }
    const r = raiz(p), desc = new Set<number>()
    if (p.length >= 4) ix.termos?.termos.forEach((t, i) => { if (t.startsWith(p)) desc.add(i) })
    return { p, r, fam: parentes(p), desc }
  })
  return { palavras, corrigida: mudou ? palavras.map((x) => x.p).join(' ') : '' }
}

/** 3 = a palavra está no cargo; 2 = variação dela; 1,5 = trabalho parecido; 1 = só citado na descrição; 0 = não serve. */
export function nota(v: Vaga, c: Consulta, ix: Indice): number {
  const t = ix.titulo.get(v.id) ?? [], desc = ix.termos?.vagas[v.id]
  let menor = 3
  for (const { p, r, fam, desc: d } of c.palavras) {
    const n = t.some((x) => x.startsWith(p)) ? 3
      : p.length >= 4 && t.some((x) => x.startsWith(r)) ? 2
      : fam.some((f) => t.some((x) => (f.length < 4 ? x === f : x.startsWith(f)))) ? 1.5
      : desc?.some((i) => d.has(i)) ? 1 : 0
    if (!n) return 0
    menor = Math.min(menor, n)
  }
  return menor
}

export const chaveLugar = (v: { lon: number; lat: number }) => `${v.lon},${v.lat}`
type Ignorar = 'texto' | 'cidade' | 'area' | 'contrato' | 'chips'
/** Filtros que não dependem da busca. `ignorar` serve para contar as opções de um filtro sem ele mesmo. */
export function passaVaga(v: Vaga, f: FiltrosVagas, hoje: number, ignorar?: Ignorar) {
  if (!f.comBanco && v.contrato === 'Banco de talentos') return false
  if (f.cidade && ignorar !== 'cidade' && v.cidade !== f.cidade) return false
  if (f.area && ignorar !== 'area' && v.area !== f.area) return false
  if (f.contrato && ignorar !== 'contrato' && v.contrato !== f.contrato) return false
  if (f.lugar && ignorar !== 'cidade' && chaveLugar(v) !== f.lugar) return false
  if (f.modo && v.modo !== f.modo) return false
  if (f.exato && (v.nivel === 'cidade' || v.nivel === 'bairro')) return false
  if (f.semAgencia && v.agencia) return false
  return !f.dias || hoje - Date.parse(v.data) <= f.dias * 86_400_000
}

export function filtrarVagas(ix: Indice, f: FiltrosVagas, hoje = Date.now()) {
  const textos = [f.texto, ...f.chips.filter((c) => c.tipo === 'texto').map((c) => c.valor)].map((t) => preparar(t, ix)).filter((c): c is Consulta => !!c)
  const digitado = f.texto.trim() ? textos[0] : undefined, outros = digitado ? textos.slice(1) : textos
  const cargos = new Set(f.chips.filter((c) => c.tipo === 'cargo').map((c) => c.valor)), empresas = new Set(f.chips.filter((c) => c.tipo === 'empresa').map((c) => c.valor))
  const minimo = f.parecidas ? 1 : 2
  const notas = new Map<string, number>()
  const base = ix.vagas.filter((v) => {
    if (empresas.size && !empresas.has(v.empresa)) return false
    // Várias escolhas de cargo somam; o que está sendo digitado estreita o resultado.
    let n = 3
    if (cargos.size || outros.length) { n = cargos.has(v.cargo) ? 3 : Math.max(0, ...outros.map((c) => nota(v, c, ix))); if (n < minimo) return false }
    if (digitado) { const d = nota(v, digitado, ix); if (d < minimo) return false; n = Math.min(n, d) }
    notas.set(v.id, n)
    return true
  })
  const contar = (campo: 'cidade' | 'area' | 'contrato') => {
    const m = new Map<string, number>()
    for (const v of base) if (passaVaga(v, f, hoje, campo)) m.set(v[campo], (m.get(v[campo]) ?? 0) + 1)
    return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR'))
  }
  const visiveis = base.filter((v) => passaVaga(v, f, hoje)).sort((a, b) => notas.get(b.id)! - notas.get(a.id)! || b.data.localeCompare(a.data))
  return { visiveis, diretas: visiveis.filter((v) => notas.get(v.id)! >= 2).length, cidades: contar('cidade'), areas: contar('area'), contratos: contar('contrato') }
}

export type Opcao = { valor: string; n: number }
export type Sugestoes = { corrigida: string; total: number; cargos: Opcao[]; parecidos: Opcao[]; empresas: Opcao[]; cidades: Opcao[]; areas: Opcao[] }
/** O que mostrar enquanto a pessoa digita. Só aparece opção que tem vaga com os filtros atuais. */
export function sugerir(q: string, ix: Indice, f: FiltrosVagas, hoje = Date.now()): Sugestoes {
  const c = preparar(q, ix), vagas = ix.vagas.filter((v) => passaVaga(v, f, hoje))
  const cargos = new Map<string, { n: number; nota: number }>(), conta = (campo: 'empresa' | 'cidade' | 'area', lista: Vaga[]) => {
    const m = new Map<string, number>(), ps = norm(q).split(' ')
    for (const v of lista) m.set(v[campo], (m.get(v[campo]) ?? 0) + 1)
    return [...m].filter(([k]) => { const t = norm(k).split(' '); return ps.every((p) => t.some((x) => x.startsWith(p))) }).map(([valor, n]) => ({ valor, n })).sort((a, b) => b.n - a.n)
  }
  let total = 0
  for (const v of vagas) {
    const n = c ? nota(v, c, ix) : 3
    if (!n) continue
    total++
    const x = cargos.get(v.cargo) ?? { n: 0, nota: 0 }
    x.n++; x.nota = Math.max(x.nota, n); cargos.set(v.cargo, x)
  }
  const ordem = [...cargos].map(([valor, x]) => ({ valor, ...x })).filter((x) => !/^(banco de|grupo )/i.test(x.valor)).sort((a, b) => b.n - a.n || a.valor.length - b.valor.length)
  const cidades = q.trim().length > 1 ? conta('cidade', ix.vagas.filter((v) => passaVaga(v, f, hoje, 'cidade'))).slice(0, 3) : []
  return {
    corrigida: c?.corrigida ?? '', total, cargos: ordem.filter((x) => x.nota >= 2).slice(0, c ? 7 : 8), parecidos: c ? ordem.filter((x) => x.nota < 2).sort((a, b) => b.nota - a.nota || b.n - a.n).slice(0, 6) : [],
    empresas: c ? conta('empresa', vagas).slice(0, 3) : [], cidades, areas: c ? conta('area', vagas).slice(0, 2) : [],
  }
}

export const classeVaga = (n: Nivel) => (n === 'endereco' || n === 'rua' ? 'alvo' : n === 'cidade' ? 'completa' : 'parcial')
export function quando(data: string, hoje = Date.now()) {
  const d = Math.floor((hoje - Date.parse(`${data}T03:00:00Z`)) / 86_400_000)
  return d <= 0 ? 'hoje' : d === 1 ? 'ontem' : d < 30 ? `há ${d} dias` : d < 60 ? 'há 1 mês' : d < 365 ? `há ${Math.floor(d / 30)} meses` : 'há mais de 1 ano'
}
