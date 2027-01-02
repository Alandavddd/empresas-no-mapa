import type { Feature, FeatureCollection, MultiPolygon, Point, Polygon, Position } from 'geojson'
import cru from './rs.json'
import type { Empresa } from './empresas'
import { chaveLugar, classeVaga, type Vaga } from './vagas'

const malha = cru as unknown as FeatureCollection<Polygon | MultiPolygon>
const aneis: Position[][] = malha.features.flatMap((f) =>
  (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).map((p) => p[0]!))

export const LIMITES_RS: [number, number, number, number] = [-57.7, -33.8, -49.6, -27.0]
export const divisa: Feature = { type: 'Feature', properties: {}, geometry: { type: 'MultiLineString', coordinates: aneis } }
/** Tudo que não é o Rio Grande do Sul, para escurecer no mapa. */
export const fora: Feature = {
  type: 'Feature', properties: {},
  geometry: { type: 'Polygon', coordinates: [[[-100, -65], [-10, -65], [-10, 15], [-100, 15], [-100, -65]], ...aneis] },
}

/** O contorno do IBGE segue a margem da água: na costa e nas lagoas, aceita até 400 m além dele. */
export function noRS(lon: number, lat: number) {
  return dentroDoContorno(lon, lat) || (lon > -53 && lat < -29.4 && circulo(lon, lat, 400, 8).some(([x, y]) => dentroDoContorno(x!, y!)))
}
function dentroDoContorno(lon: number, lat: number) {
  return aneis.some((a) => {
    let dentro = false
    for (let i = 0, j = a.length - 1; i < a.length; j = i++) {
      const [xi, yi] = a[i] as [number, number], [xj, yj] = a[j] as [number, number]
      if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) dentro = !dentro
    }
    return dentro
  })
}

const GRAU = 111_320
export function circulo(lon: number, lat: number, raio: number, lados = 72): Position[] {
  const c = Math.cos((lat * Math.PI) / 180)
  return Array.from({ length: lados + 1 }, (_, i) => {
    const a = ((i % lados) / lados) * 2 * Math.PI
    return [lon + (raio * Math.sin(a)) / (GRAU * c), lat + (raio * Math.cos(a)) / GRAU]
  })
}

/** Junta as empresas ou vagas em hexágonos; a altura da coluna é a quantidade. */
export function colunas(lista: { lon: number; lat: number }[], lat0: number, raio: number): FeatureCollection<Polygon> {
  const r = raio / 14, c = Math.cos((lat0 * Math.PI) / 180), dx = r * Math.sqrt(3), dy = r * 1.5
  const celulas = new Map<string, { x: number; y: number; n: number }>()
  for (const e of lista) {
    const x = e.lon * GRAU * c, y = e.lat * GRAU
    let melhor = { x: 0, y: 0, d: Infinity, k: '' }
    const j0 = Math.floor(y / dy)
    for (const j of [j0, j0 + 1]) {
      const desvio = j % 2 ? 0.5 : 0
      const i = Math.round(x / dx - desvio), cx = (i + desvio) * dx, cy = j * dy, d = (cx - x) ** 2 + (cy - y) ** 2
      if (d < melhor.d) melhor = { x: cx, y: cy, d, k: `${i},${j}` }
    }
    const cel = celulas.get(melhor.k) ?? { x: melhor.x, y: melhor.y, n: 0 }
    cel.n++
    celulas.set(melhor.k, cel)
  }
  const maior = Math.max(1, ...[...celulas.values()].map((x) => x.n))
  return {
    type: 'FeatureCollection',
    features: [...celulas.values()].map(({ x, y, n }) => ({
      type: 'Feature', properties: { n, v: n / maior, h: Math.sqrt(n / maior) * raio * 0.45 },
      geometry: { type: 'Polygon', coordinates: [circulo(x / (GRAU * c), y / GRAU, r * 0.93, 6)] },
    })),
  }
}

export const pontos = (lista: Empresa[], cor: (e: Empresa) => string): FeatureCollection<Point> => ({
  type: 'FeatureCollection',
  features: lista.map((e) => ({
    type: 'Feature', properties: { id: e.id, n: 1, nome: e.nome, tipo: e.tipo, classe: cor(e) },
    geometry: { type: 'Point', coordinates: [e.lon, e.lat] },
  })),
})

/** Vagas no mesmo ponto (a mesma loja, ou o centro da cidade quando só ela é conhecida) viram um marcador com a quantidade. */
export function pontosVagas(lista: Vaga[]): FeatureCollection<Point> {
  const lugares = new Map<string, Vaga[]>()
  for (const v of lista) { const k = chaveLugar(v), l = lugares.get(k); if (l) l.push(v); else lugares.set(k, [v]) }
  return {
    type: 'FeatureCollection',
    features: [...lugares].map(([lugar, vs]) => {
      const v = vs[0]!, um = vs.length === 1
      const onde = v.nivel === 'cidade' ? `${v.cidade}, local não informado` : v.nivel === 'bairro' ? `${v.bairro}, ${v.cidade}` : vs.every((x) => x.empresa === v.empresa) ? v.empresa : v.cidade
      return { type: 'Feature', properties: { id: v.id, lugar, n: vs.length, nome: um ? v.titulo : '', tipo: um ? v.empresa : onde, classe: classeVaga(v.nivel) }, geometry: { type: 'Point', coordinates: [v.lon, v.lat] } }
    }),
  }
}
