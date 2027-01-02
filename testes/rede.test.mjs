import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import test from 'node:test'
// rede.ts importa arquivos sem extensão; para testar só a disputa entre servidores, isola a função.
const s = readFileSync(new URL('../src/rede.ts', import.meta.url), 'utf8'), i = s.indexOf('export async function primeiroQueResponder'), f = s.indexOf('\n}\n', i) + 2
const { primeiroQueResponder } = await import(`data:text/javascript,${encodeURIComponent(stripTypeScriptTypes(`const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms))\n${s.slice(i, f)}`))}`)
const ok = (v, ms) => () => new Promise((r) => setTimeout(r, ms, v)), ruim = (ms) => () => new Promise((_, r) => setTimeout(r, ms, new Error('ocupado')))
const sinal = new AbortController().signal

test('se o primeiro servidor falha, usa o segundo na hora', async () => { const t = Date.now(); assert.equal(await primeiroQueResponder([ruim(5), ok('b', 5)], sinal, 1000), 'b'); assert.ok(Date.now() - t < 500) })
test('se o primeiro demora, não fica esperando por ele', async () => assert.equal(await primeiroQueResponder([ok('a', 2000), ok('b', 5)], sinal, 30), 'b'))
test('se todos falham, avisa', async () => assert.rejects(primeiroQueResponder([ruim(1), ruim(1)], sinal, 20)))
