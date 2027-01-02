// Monta coleta/unidades.json: empresas com nome no mapa do RS (OpenStreetMap). Serve para achar a loja de uma vaga sem endereço.
import { writeFileSync } from 'node:fs'
import { baixar, esperar } from './fontes.mjs'
import { norm } from './texto.mjs'

const PARTES = [
  'nwr(area.a)[name][shop];',
  'nwr(area.a)[name][office];nwr(area.a)[name][healthcare];nwr(area.a)[name][industrial];nwr(area.a)[name][man_made=works];',
  'nwr(area.a)[name][amenity~"^(restaurant|fast_food|cafe|pharmacy|hospital|clinic|school|university|college|bank|fuel|bar)$"];nwr(area.a)[name][tourism~"^(hotel|motel|hostel)$"];',
  'nwr(area.a)[name][landuse~"^(industrial|commercial|retail)$"];nwr(area.a)[name][building~"^(industrial|commercial|retail|warehouse|hospital|supermarket)$"];',
]
const SERVIDORES = ['https://overpass.private.coffee/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass-api.de/api/interpreter']
const achadas = new Map()
for (const parte of PARTES) {
  let certo = false
  for (let i = 0; i < 9 && !certo; i++) try {
    const data = `[out:json][timeout:120];area["ISO3166-2"="BR-RS"]->.a;(${parte});out tags center qt;`
    const j = JSON.parse(await baixar(SERVIDORES[i % 3], { method: 'POST', body: new URLSearchParams({ data }), signal: AbortSignal.timeout(130_000) }, 1))
    if (j.remark || !j.elements.length) throw new Error(j.remark ?? 'vazio')
    for (const e of j.elements) achadas.set(e.type + e.id, e)
    certo = true
  } catch (e) { console.log(e.message); await esperar(12_000) }
  if (!certo) throw new Error('servidores ocupados; tente mais tarde')
}
gravar([...achadas.values()])
function gravar(elementos) {
  const r = (x) => Math.round(x * 1e5) / 1e5
  const linhas = elementos.map((e) => [norm(e.tags.name), r(e.lon ?? e.center.lon), r(e.lat ?? e.center.lat)]).filter((l) => l[0].length > 2)
  writeFileSync(new URL('./unidades.json', import.meta.url), JSON.stringify(linhas))
  console.log(linhas.length, 'empresas')
}
