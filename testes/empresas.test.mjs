import test from 'node:test'
import assert from 'node:assert/strict'
import { celular, ler, passa, planilha, presenca, telefone } from '../src/empresas.ts'

const e = (tags) => ler({ type: 'node', id: 1, lat: -30, lon: -51, tags: { name: 'Teste', shop: 'bakery', ...tags } }, 'Canoas')
const f = { site: 'sem', instagram: 'sem', telefone: false, semRedes: true, ramo: null }

test('Instagram no campo de site não conta como site', () => {
  const p = presenca({ website: 'https://www.instagram.com/padaria' })
  assert.equal(p.site, ''); assert.equal(p.instagram, 'https://www.instagram.com/padaria')
  assert.equal(presenca({ website: 'https://wa.me/5551999990000' }).site, '')
  assert.equal(presenca({ website: 'padaria.com.br' }).site, 'https://padaria.com.br/')
  assert.equal(presenca({ 'contact:instagram': '@padaria' }).instagram, 'https://www.instagram.com/padaria')
  assert.equal(presenca({ website: 'https://notinstagram.com' }).instagram, '')
})
test('link perigoso é descartado', () => {
  assert.equal(presenca({ website: 'javascript:alert(1)' }).site, '')
  assert.equal(presenca({ 'contact:instagram': 'javascript:alert(1)//x.com' }).instagram, '')
})
test('combinações de filtro', () => {
  const nada = e({}), site = e({ website: 'a.com.br' }), insta = e({ instagram: 'a' }), rede = e({ brand: 'X' })
  assert.deepEqual([nada, site, insta, rede].map((x) => passa(x, f)), [true, false, false, false])
  assert.equal(passa(insta, { ...f, instagram: 'com' }), true)
  assert.equal(passa(site, { ...f, site: 'com' }), true)
  assert.equal(passa(nada, { ...f, telefone: true }), false)
})
test('o que você conferiu vale mais que o cadastro', () => {
  const x = e({})
  assert.equal(passa(x, f, { empresa: x, site: true }), false)
  assert.equal(passa(x, f, { empresa: x, situacao: 'descartada' }), false)
})
test('telefones', () => {
  assert.equal(telefone('+55 51 99999-0000'), '(51) 99999-0000')
  assert.equal(telefone('+55 51 3333-0000'), '(51) 3333-0000')
  assert.equal(telefone('051 3333 0000'), '(51) 3333-0000')
  assert.equal(telefone('0800 123 4567'), '0800 123 4567')
  assert.equal(celular(e({ phone: '+55 51 3333-0000; +55 51 99999-0000' })), '(51) 99999-0000')
})
test('planilha não executa fórmula', () => {
  assert.match(planilha([e({ name: '=1+1' })], {}), /"'=1\+1"/)
})
