import { consulta, ler, type Elemento, type Empresa } from './empresas'
import { LIMITES_RS, noRS } from './geo'
import { lugaresDe, maisPerto, type Base } from './lugares'

// Servidores públicos e gratuitos do OpenStreetMap. Qualquer um deles pode estar ocupado ou fora do ar.
const SERVIDORES = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter']
const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms))
export const LIMITE = 6000

export type Lugar = { id: string; nome: string; detalhe: string; lon: number; lat: number }
type Foto = { features: { geometry: { coordinates: [number, number] }; properties: Record<string, string> }[] }

type Resposta = { elements: Elemento[]; remark?: string }
async function perguntar(url: string, q: string, sinal: AbortSignal): Promise<Resposta> {
  const r = await fetch(url, { method: 'POST', body: new URLSearchParams({ data: q }), signal: AbortSignal.any([sinal, AbortSignal.timeout(45_000)]) })
  if (!r.ok) throw new Error(String(r.status))
  const j = (await r.json()) as Resposta
  // O servidor responde 200 mesmo quando desiste no meio: o aviso vem em "remark".
  if (j.remark && /error|timed out/i.test(j.remark)) throw new Error('incompleta')
  return j
}
/** Pergunta a um servidor; se ele falhar ou demorar mais de 5 s, chama o próximo sem desistir do primeiro. Vale quem responder antes. */
export async function primeiroQueResponder<T>(pedidos: ((s: AbortSignal) => Promise<T>)[], sinal: AbortSignal, demora = 5000): Promise<T> {
  const fim = new AbortController(), todos = AbortSignal.any([sinal, fim.signal])
  try {
    const emCurso: Promise<T>[] = []
    for (const p of pedidos) {
      const este = p(todos); emCurso.push(este)
      este.catch(() => {})
      const r = await Promise.race([Promise.any(emCurso).then((v) => ({ v }), () => null), esperar(demora).then(() => null)])
      if (r) return r.v
      sinal.throwIfAborted()
    }
    return await Promise.any(emCurso)
  } finally { fim.abort() }
}

const GUARDA = 'empresas-1', DIAS = 7
async function guardada(chave: string) { try { const r = await (await caches.open(GUARDA)).match(chave); return r ? ((await r.json()) as { em: number; j: Resposta }) : null } catch { return null } }
async function guardar(chave: string, j: Resposta) { try { await (await caches.open(GUARDA)).put(chave, new Response(JSON.stringify({ em: Date.now(), j }))) } catch { /* sem espaço ou navegação privada */ } }

export async function buscarEmpresas(lat: number, lon: number, raio: number, nomeDaCidade: Promise<string>, sinal: AbortSignal) {
  const q = consulta(lat, lon, raio, LIMITE), chave = `/area/${lat.toFixed(5)},${lon.toFixed(5)},${raio}`
  const velha = await guardada(chave)
  let j: Resposta
  if (velha && Date.now() - velha.em < DIAS * 86_400_000) j = velha.j
  else try {
    const rodada = SERVIDORES.map((url) => (s: AbortSignal) => perguntar(url, q, s))
    j = await primeiroQueResponder(rodada, sinal).catch(async () => { sinal.throwIfAborted(); await esperar(3000); return primeiroQueResponder(rodada, sinal) })
    void guardar(chave, j)
  } catch (erro) { if (sinal.aborted || !velha) throw erro; j = velha.j }
  const cidade = await nomeDaCidade
  const lista = j.elements.map((e) => ler(e, cidade)).filter((e): e is Empresa => !!e && noRS(e.lon, e.lat))
  return { lista, cidade, cortada: j.elements.length >= LIMITE }
}

const base = () => import('../coleta/lugares.json').then((m) => m.default as unknown as Base)

/** Cidades e bairros saem da base do próprio site; o Photon acrescenta as ruas quando responde. */
export async function buscarLugares(q: string, signal: AbortSignal): Promise<Lugar[]> {
  const daqui = lugaresDe(q, await base())
  const deFora = await ruas(q, AbortSignal.any([signal, AbortSignal.timeout(daqui.length ? 2500 : 8000)])).catch((e) => { if (signal.aborted || !daqui.length) throw e; return [] })
  const vistos = new Set(daqui.map((l) => l.nome + l.detalhe))
  return [...daqui, ...deFora.filter((l) => !vistos.has(l.nome + l.detalhe))].slice(0, 9)
}
async function ruas(q: string, signal: AbortSignal): Promise<Lugar[]> {
  const p = new URLSearchParams({ q, limit: '20', bbox: LIMITES_RS.join(',') })
  for (const camada of ['city', 'district', 'locality', 'street']) p.append('layer', camada)
  const r = await fetch(`https://photon.komoot.io/api/?${p}`, { signal })
  if (!r.ok) throw new Error('busca')
  const j = (await r.json()) as Foto
  const vistos = new Set<string>()
  return j.features.flatMap(({ geometry: { coordinates: [lon, lat] }, properties: x }) => {
    const detalhe = [x.type === 'street' ? x.district : '', x.city !== x.name ? x.city : '', 'RS'].filter(Boolean).join(' · ')
    const chave = `${x.name}|${detalhe}`
    if (!x.name || !noRS(lon, lat) || vistos.has(chave)) return []
    vistos.add(chave)
    return [{ id: `${x.osm_type}${x.osm_id}`, nome: x.name, detalhe, lon, lat }]
  }).slice(0, 8)
}

export async function cidadeDe(lat: number, lon: number, signal: AbortSignal): Promise<string> {
  try {
    const r = await fetch(`https://photon.komoot.io/reverse?lat=${lat}&lon=${lon}`, { signal: AbortSignal.any([signal, AbortSignal.timeout(1500)]) })
    const p = ((await r.json()) as Foto).features[0]?.properties
    const c = p?.city ?? (p?.type === 'city' ? p.name : undefined)
    if (c) return c
  } catch { /* usa a base do site */ }
  return maisPerto(lat, lon, await base())
}
