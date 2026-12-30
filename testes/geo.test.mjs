import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

// O Vite lê JSON direto; o Node pede um atributo a mais, então o teste usa uma cópia ajustada.
const pasta = mkdtempSync(join(import.meta.dirname, 'tmp-'))
writeFileSync(join(pasta, 'geo.ts'), readFileSync(new URL('../src/geo.ts', import.meta.url), 'utf8')
  .replace("'./rs.json'", "'../../src/rs.json' with { type: 'json' }"))
const { noRS, colunas, circulo } = await import(pathToFileURL(join(pasta, 'geo.ts')).href)
rmSync(pasta, { recursive: true })

test('cidades de divisa e da orla', () => {
  for (const [x, y] of [[-51.2415, -30.0342], [-51.2335, -30.137], [-52.0986, -32.035], [-49.727, -29.335], [-55.533, -30.891], [-52.274, -27.634]]) assert.ok(noRS(x, y), `${x},${y}`)
  for (const [x, y] of [[-55.545, -30.912], [-49.3, -28.7], [-48.55, -27.6], [-46.6, -23.5]]) assert.ok(!noRS(x, y), `${x},${y}`)
})
test('as colunas somam todas as empresas', () => {
  const lista = circulo(-51.2, -30, 800, 50).map(([lon, lat]) => ({ lon, lat }))
  const c = colunas(lista, -30, 1000)
  assert.equal(c.features.reduce((s, f) => s + f.properties.n, 0), 51)
})
