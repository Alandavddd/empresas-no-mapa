import { consulta, ler, type Elemento, type Empresa } from './empresas'
import { LIMITES_RS, noRS } from './geo'

// Servidores públicos e gratuitos do OpenStreetMap. O segundo só entra se o primeiro falhar.
const SERVIDORES = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter']
export const LIMITE = 6000

export type Lugar = { id: string; nome: string; detalhe: string; lon: number; lat: number }
type Foto = { features: { geometry: { coordinates: [number, number] }; properties: Record<string, string> }[] }

export async function buscarEmpresas(lat: number, lon: number, raio: number, cidade: string, sinal: AbortSignal) {
  for (const url of SERVIDORES) {
    try {
      const r = await fetch(url, {
        method: 'POST', body: new URLSearchParams({ data: consulta(lat, lon, raio, LIMITE) }),
        signal: AbortSignal.any([sinal, AbortSignal.timeout(45_000)]),
      })
      if (!r.ok) continue
      const j = (await r.json()) as { elements: Elemento[]; remark?: string }
      // O servidor responde 200 mesmo quando desiste no meio: o aviso vem em "remark".
      if (j.remark && /error|timed out/i.test(j.remark)) continue
      const lista = j.elements.map((e) => ler(e, cidade)).filter((e): e is Empresa => !!e && noRS(e.lon, e.lat))
      return { lista, cortada: j.elements.length >= LIMITE }
    } catch (erro) {
      if (sinal.aborted) throw erro
    }
  }
  throw new Error('sem resposta')
}

export async function buscarLugares(q: string, signal: AbortSignal): Promise<Lugar[]> {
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
    const r = await fetch(`https://photon.komoot.io/reverse?lat=${lat}&lon=${lon}`, { signal: AbortSignal.any([signal, AbortSignal.timeout(6000)]) })
    const p = ((await r.json()) as Foto).features[0]?.properties
    return p?.city ?? (p?.type === 'city' ? p.name : '') ?? ''
  } catch { return '' }
}
