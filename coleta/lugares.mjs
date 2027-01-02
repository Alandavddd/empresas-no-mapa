// Monta coleta/lugares.json: cidades (IBGE) e bairros do RS com posição (OpenStreetMap). Roda uma vez; só repetir se faltar bairro.
import { writeFileSync } from 'node:fs'
import { baixar } from './fontes.mjs'
import { norm } from './texto.mjs'

const consulta = '[out:json][timeout:90];area["ISO3166-2"="BR-RS"]->.a;nwr(area.a)[place~"^(city|town|village|suburb|neighbourhood|quarter)$"][name];out tags center;'
let j
for (const s of ['https://overpass.private.coffee/api/interpreter', 'https://overpass-api.de/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass.private.coffee/api/interpreter'])
  try { j = JSON.parse(await baixar(s, { method: 'POST', body: new URLSearchParams({ data: consulta }), signal: AbortSignal.timeout(60_000) }, 1)); if (j.elements.length > 500) break } catch (e) { console.log(s, e.message) }
if (!(j?.elements.length > 500)) throw new Error('sem resposta do OpenStreetMap')
const ibge = JSON.parse(await baixar('https://servicodados.ibge.gov.br/api/v1/localidades/estados/43/municipios'))
const pos = (e) => [e.lon ?? e.center.lon, e.lat ?? e.center.lat].map((x) => Math.round(x * 1e5) / 1e5)
const peso = { city: 0, town: 1, village: 2 }
const sedes = j.elements.filter((e) => e.tags.place in peso).sort((a, b) => peso[a.tags.place] - peso[b.tags.place] || (a.type === 'node' ? -1 : 1))
const cidades = {}, faltam = []
for (const { nome } of ibge) { const e = sedes.find((x) => norm(x.tags.name) === norm(nome)); if (e) cidades[norm(nome)] = [nome, ...pos(e)]; else faltam.push(nome) }
for (const nome of faltam.splice(0)) { // alguma sede que o mapa não marca como cidade
  const { features: [f] } = JSON.parse(await baixar(`https://photon.komoot.io/api/?${new URLSearchParams({ q: `${nome}, Rio Grande do Sul`, limit: '1', bbox: '-57.7,-33.8,-49.6,-27.0' })}`))
  if (f) cidades[norm(nome)] = [nome, ...f.geometry.coordinates]; else faltam.push(nome)
}
const km = (a, b) => Math.hypot((a[0] - b[0]) * 96.4, (a[1] - b[1]) * 111.3)
const bairros = {}
for (const e of j.elements) {
  if (!/suburb|neighbourhood|quarter/.test(e.tags.place)) continue
  const p = pos(e)
  const [c] = Object.entries(cidades).map(([k, [, ...q]]) => [k, km(p, q)]).sort((a, b) => a[1] - b[1])[0]
  const perto = km(p, cidades[c].slice(1)); if (perto < 25) (bairros[c] ??= {})[norm(e.tags.name)] ??= [...p, e.tags.name]
}
writeFileSync(new URL('./lugares.json', import.meta.url), JSON.stringify({ cidades, bairros }))
console.log(Object.keys(cidades).length, 'cidades; sem posição:', faltam.join(', ') || 'nenhuma', '; bairros:', Object.values(bairros).reduce((n, b) => n + Object.keys(b).length, 0))
