import { norm } from './vagas'
import type { Lugar } from './rede'

export type Base = { cidades: Record<string, [string, number, number]>; bairros: Record<string, Record<string, [number, number, string]>> }

/** Cidades e bairros que combinam com o texto: "centro canoas" também serve. */
export function lugaresDe(q: string, b: Base): Lugar[] {
  const ps = norm(q).split(' ')
  const serve = (t: string[]) => ps.every((p) => t.some((x) => x.startsWith(p)))
  const cidades = Object.entries(b.cidades).filter(([k]) => serve(k.split(' '))).sort(([x], [y]) => Number(y.startsWith(ps[0]!)) - Number(x.startsWith(ps[0]!)) || x.length - y.length)
    .slice(0, 4).map(([k, [nome, lon, lat]]) => ({ id: `c-${k}`, nome, detalhe: 'RS', lon, lat }))
  const bairros: Lugar[] = []
  for (const [c, lista] of Object.entries(b.bairros)) for (const [k, [lon, lat, nome]] of Object.entries(lista)) {
    const t = k.split(' ')
    if (t.some((x) => x.startsWith(ps[0]!)) && serve([...t, ...c.split(' ')])) bairros.push({ id: `b-${c}-${k}`, nome, detalhe: `${b.cidades[c]?.[0]} · RS`, lon, lat })
  }
  return [...cidades, ...bairros.sort((x, y) => x.nome.length - y.nome.length).slice(0, 4)]
}
export function maisPerto(lat: number, lon: number, b: Base): string {
  let nome = '', d = Infinity
  for (const [n, x, y] of Object.values(b.cidades)) { const k = ((x - lon) * 0.866) ** 2 + (y - lat) ** 2; if (k < d) { d = k; nome = n } }
  return nome
}
