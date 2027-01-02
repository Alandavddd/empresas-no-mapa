// Coleta diária das vagas. Uso: node coleta/index.mjs <pasta de saída> [vagas já baixadas.json]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { baixar, emParalelo, gupy, solides } from './fontes.mjs'
import { criarLocalizador } from './local.mjs'
import { areaDe, cargoDe, norm, semLtda, tituloLegivel, trecho } from './texto.mjs'

const saida = process.argv[2] ?? 'public/dados', cru = process.argv[3]
mkdirSync(saida, { recursive: true })
const ler = (n, padrao) => { const p = join(saida, n); return existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : padrao }
const lugares = JSON.parse(readFileSync(new URL('./lugares.json', import.meta.url), 'utf8'))
const unidades = JSON.parse(readFileSync(new URL('./unidades.json', import.meta.url), 'utf8'))
const LIMITE_MS = Number(process.env.LIMITE_MIN ?? 30) * 60_000, inicio = Date.now()

// 1. Baixar. Se uma fonte cair, ficam as vagas dela da última coleta.
const antigas = ler('vagas.json', { vagas: [] }), termosAntigos = ler('termos.json', { termos: [], vagas: {} })
let vagas = [], mantidas = []
const fontes = {}
if (cru) vagas = JSON.parse(readFileSync(cru, 'utf8'))
else for (const [nome, r] of (await Promise.allSettled([gupy(), solides()])).map((r, i) => [['Gupy', 'Sólides'][i], r])) {
  const antes = antigas.vagas.filter((v) => v.fonte === nome).length
  if (r.status === 'fulfilled' && r.value.length > antes * 0.4 && r.value.length) { vagas.push(...r.value); continue }
  console.log(`${nome} falhou: ${r.reason?.message ?? `só ${r.value.length} vagas, antes eram ${antes}`}. Mantendo as anteriores.`)
  mantidas.push(...antigas.vagas.filter((v) => v.fonte === nome))
}
if (!vagas.length && !mantidas.length) throw new Error('nenhuma fonte respondeu')

// 2. Localizar, guardando cada endereço já procurado para não perguntar de novo amanhã.
const cache = ler('locais.json', {}), usados = {}
let perguntas = 0, falhas = 0, fila = Promise.resolve()
async function procurarRua(rua, numero, cidade) {
  const k = norm(`${rua} ${numero} ${cidade}`)
  if (k in cache) return (usados[k] = cache[k])
  // Uma pergunta por vez, no máximo uma por segundo: é a regra do Nominatim, que é gratuito.
  const vez = fila; let soltar; fila = new Promise((r) => { soltar = r })
  await vez
  if (k in cache) { soltar(); return (usados[k] = cache[k]) }
  if (Date.now() - inicio > LIMITE_MS || falhas > 5) { soltar(); return [] }
  setTimeout(soltar, 1200)
  try {
    const j = JSON.parse(await baixar(`https://nominatim.openstreetmap.org/search?${new URLSearchParams({ street: `${numero} ${rua}`.trim(), city: cidade, state: 'Rio Grande do Sul', country: 'Brasil', format: 'jsonv2', addressdetails: '1', limit: '4' })}`, {}, 1))
    if (++perguntas % 100 === 0) console.log(`${perguntas} endereços procurados`)
    falhas = 0
    return (usados[k] = cache[k] = j.map(({ lon, lat, address: e }) => ({ rua: e.road ?? '', numero: e.house_number ?? '', cidade: e.city ?? e.town ?? e.municipality ?? e.village ?? '', lon: Number(lon), lat: Number(lat) })))
  } catch (e) { falhas++; console.log(`endereço não respondido: ${e.message}`); return [] }
}
const localizar = criarLocalizador(lugares, procurarRua, unidades)
const locais = await emParalelo(vagas, 6, localizar)

// 3. Montar os arquivos do site. Da descrição vão só um trecho curto e as palavras, para a busca; o texto completo fica no site original.
const PARADA = new Set('para como mais pelo pela pelos pelas este esta esse essa isso voce nossa nosso nossos nossas sera serao seus suas com dos das nos nas uma por que sem sobre entre todos todas toda todo muito tambem quando onde quem cada aqui estar fazer parte dia area vaga vagas empresa trabalho atividades requisitos beneficios descricao responsabilidades local horario atuar realizar experiencia conhecimento ensino completo desejavel diferencial qualificacoes atribuicoes informacoes adicionais oferecemos busca buscamos oportunidade time equipe rio grande vale plano auxilio'.split(' '))
const lugaresConhecidos = new Set([...Object.keys(lugares.cidades), ...Object.values(lugares.bairros).flatMap(Object.keys).filter((b) => b.length > 4 && !/^(industrial|industria|operario|comercial|universitario|motorista)$/.test(b)), 'rio grande do sul', 'zona sul', 'zona norte', 'poa', 'centro', 'grande porto alegre'])
const prontas = vagas.flatMap((v, i) => {
  const l = locais[i]; if (!l || !/^https:\/\//.test(v.url) || /\bteste\b.*(lentid|workflow)|workflow.*\bteste\b/i.test(v.titulo)) return []
  const cargo = cargoDe(v.titulo, lugaresConhecidos, v.empresa)
  return [{
    id: v.id, fonte: v.fonte, titulo: tituloLegivel(v.titulo), cargo, area: v.contrato === 'Estágio' || v.contrato === 'Aprendiz' ? 'Estágio e aprendiz' : areaDe(v.titulo) === 'Outras' ? areaDe(cargo) : areaDe(v.titulo),
    empresa: semLtda(v.empresa), cidade: l.cidade, bairro: l.bairro || undefined, rua: l.rua || undefined, lon: Math.round(l.lon * 1e5) / 1e5, lat: Math.round(l.lat * 1e5) / 1e5,
    nivel: l.nivel, agencia: l.agencia || undefined, url: v.url, data: v.data, modo: v.modo, contrato: /banco de (talentos|cadastro|oportunidades|curr[íi]culos)|cadastro reserva/i.test(v.titulo) ? 'Banco de talentos' : v.contrato,
    salario: v.salario?.length ? v.salario : undefined, trecho: trecho(v.descricao), _p: [...new Set(norm(v.descricao).split(' ').filter((p) => p.length > 3 && !/\d/.test(p) && !PARADA.has(p)))],
  }]
})
const freq = new Map(); for (const v of prontas) for (const p of v._p) freq.set(p, (freq.get(p) ?? 0) + 1)
for (const v of mantidas) v._p = (termosAntigos.vagas[v.id] ?? []).map((i) => termosAntigos.termos[i])
const todas = [...prontas, ...mantidas].sort((a, b) => b.data.localeCompare(a.data))
// "Farmaceutico" e "Farmacêutico" viram o mesmo cargo: vale a grafia com mais acentos.
const acentos = (x) => x.normalize('NFD').length - x.length, grafia = new Map()
for (const { cargo } of todas) { const k = norm(cargo); if (!grafia.has(k) || acentos(cargo) > acentos(grafia.get(k))) grafia.set(k, cargo) }
for (const v of todas) v.cargo = grafia.get(norm(v.cargo))
const indice = new Map(), porVaga = {}, teto = prontas.length * 0.1
for (const v of todas) {
  porVaga[v.id] = v._p.filter((p) => !freq.has(p) || (freq.get(p) >= 3 && freq.get(p) <= teto)).slice(0, 70).map((p) => indice.get(p) ?? (indice.set(p, indice.size), indice.size - 1))
  delete v._p
}
for (const v of todas) fontes[v.fonte] = (fontes[v.fonte] ?? 0) + 1
writeFileSync(join(saida, 'vagas.json'), JSON.stringify({ atualizado: new Date().toISOString(), fontes, vagas: todas }))
writeFileSync(join(saida, 'termos.json'), JSON.stringify({ termos: [...indice.keys()], vagas: porVaga }))
writeFileSync(join(saida, 'locais.json'), JSON.stringify(Date.now() - inicio > LIMITE_MS || falhas > 5 || mantidas.length ? cache : usados))
const conta = (k) => JSON.stringify(todas.reduce((o, v) => ({ ...o, [v[k]]: (o[v[k]] ?? 0) + 1 }), {}))
console.log(`${todas.length} vagas (${vagas.length - prontas.length} sem cidade do RS) em ${Math.round((Date.now() - inicio) / 1000)} s, ${perguntas} endereços novos\nlocal: ${conta('nivel')}\nárea: ${conta('area')}\ncontrato: ${conta('contrato')}\nagência: ${todas.filter((v) => v.agencia).length}`)
