import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

// O Vite lê JSON direto; o Node pede um atributo a mais, então o teste usa uma cópia ajustada.
const pasta = mkdtempSync(join(import.meta.dirname, 'tmp-'))
writeFileSync(join(pasta, 'geo.ts'), readFileSync(new URL('../src/geo.ts', import.meta.url), 'utf8')
  .replace("'./rs.json'", "'../../src/rs.json' with { type: 'json' }").replace("'./vagas'", "'../../src/vagas.ts'"))
writeFileSync(join(pasta, 'lugares.ts'), readFileSync(new URL('../src/lugares.ts', import.meta.url), 'utf8').replace("'./vagas'", "'../../src/vagas.ts'"))
const { lugaresDe, maisPerto } = await import(pathToFileURL(join(pasta, 'lugares.ts')).href)
const { noRS, colunas, circulo, pontosVagas } = await import(pathToFileURL(join(pasta, 'geo.ts')).href)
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
test('vagas no mesmo ponto viram um marcador só, sem perder nenhuma', () => {
  const v = (id, lon) => ({ id, lon, lat: -30, nivel: 'cidade', cidade: 'Canoas', empresa: 'A', titulo: 'B' })
  const p = pontosVagas([v('1', -51), v('2', -51), v('3', -52)])
  assert.deepEqual(p.features.map((f) => f.properties.n), [2, 1])
})
test('busca de cidades e bairros sem depender de servidor', () => {
  const b = { cidades: { canoas: ['Canoas', -51.18, -29.92], 'porto alegre': ['Porto Alegre', -51.23, -30.03] }, bairros: { canoas: { igara: [-51.17, -29.9, 'Igara'] }, 'porto alegre': { 'bom fim': [-51.21, -30.03, 'Bom Fim'] } } }
  assert.equal(lugaresDe('porto', b)[0].nome, 'Porto Alegre')
  assert.equal(lugaresDe('igara canoas', b)[0].nome, 'Igara')
  assert.equal(maisPerto(-29.93, -51.17, b), 'Canoas')
})
