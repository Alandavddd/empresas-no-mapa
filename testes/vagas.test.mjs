import assert from 'node:assert/strict'
import test from 'node:test'
import { SEM_FILTRO, filtrarVagas, indexar, preparar, raiz, sugerir } from '../src/vagas.ts'

const HOJE = Date.parse('2027-01-02T12:00:00Z')
const v = (id, titulo, extra = {}) => ({ id, fonte: 'Gupy', titulo, cargo: titulo, area: 'Outras', empresa: 'Acme', cidade: 'Canoas', lon: -51.1, lat: -29.9, nivel: 'cidade', url: 'https://x.y', data: '2027-01-01', modo: 'Presencial', contrato: 'CLT', trecho: '', ...extra })
const vagas = [
  v('1', 'Operador de máquina'), v('2', 'Auxílio operacional', { cidade: 'Pelotas' }), v('3', 'Auxiliar de produção'), v('4', 'Dentista', { data: '2026-10-01' }),
  v('5', 'Vendedora externa', { empresa: 'Lojas Beta', nivel: 'endereco' }), v('6', 'Banco de talentos operador', { contrato: 'Banco de talentos' }), v('7', 'Líder de equipe'), v('8', 'Auxiliar de cozinha', { agencia: true }),
]
const ix = indexar(vagas, { termos: ['empilhadeira', 'planilhas'], vagas: { 7: [0], 4: [1] } })
const ids = (f) => filtrarVagas(ix, { ...SEM_FILTRO, ...f }, HOJE).visiveis.map((x) => x.id).sort().join('')

test('"operador" também encontra "Auxílio operacional" e produção', () => {
  assert.equal(raiz('operador'), 'oper')
  assert.equal(ids({ texto: 'operador' }), '123')
  assert.equal(ids({ texto: 'operador', parecidas: false }), '12')
  assert.equal(filtrarVagas(ix, { ...SEM_FILTRO, texto: 'operador' }, HOJE).visiveis[0].id, '1', 'o cargo exato vem primeiro')
})
test('sugere cargos parecidos enquanto digita', () => {
  const s = sugerir('operad', ix, SEM_FILTRO, HOJE)
  assert.deepEqual(s.cargos.map((o) => o.valor), ['Operador de máquina'])
  const t = sugerir('operador', ix, SEM_FILTRO, HOJE)
  assert.ok(t.cargos.some((o) => o.valor === 'Auxílio operacional'))
  assert.ok(t.parecidos.some((o) => o.valor === 'Auxiliar de produção'))
})
test('corrige erro de digitação', () => { assert.equal(preparar('dentsta', ix).corrigida, 'dentista'); assert.equal(ids({ texto: 'dentsta' }), '4') })
test('acha palavra que só está na descrição', () => assert.equal(ids({ texto: 'empilhadeira' }), '7'))
test('todas as palavras precisam servir', () => assert.equal(ids({ texto: 'auxiliar de cozinha' }), '8'))
test('filtros se somam, cargos escolhidos se juntam', () => {
  assert.equal(ids({ cidade: 'Pelotas' }), '2')
  assert.equal(ids({ chips: [{ tipo: 'cargo', valor: 'Dentista' }, { tipo: 'cargo', valor: 'Líder de equipe' }] }), '47')
  assert.equal(ids({ chips: [{ tipo: 'empresa', valor: 'Lojas Beta' }] }), '5')
  assert.equal(ids({ exato: true }), '5'); assert.equal(ids({ semAgencia: true }), '123457'); assert.equal(ids({ comBanco: true }), '12345678'); assert.equal(ids({ dias: 30 }), '123578')
})
test('a contagem por cidade ignora a própria cidade', () => assert.deepEqual(filtrarVagas(ix, { ...SEM_FILTRO, cidade: 'Pelotas' }, HOJE).cidades, [['Canoas', 6], ['Pelotas', 1]]))
