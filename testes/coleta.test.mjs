import assert from 'node:assert/strict'
import test from 'node:test'
import { lerSolides } from '../coleta/fontes.mjs'
import { criarLocalizador } from '../coleta/local.mjs'
import { areaDe, bairroNoTexto, cargoDe, desgrudar, ehAgencia, enderecoNoTexto, norm, separarRua, trecho } from '../coleta/texto.mjs'

const lugares = { cidades: { canoas: ['Canoas', -51.18, -29.92], cachoeirinha: ['Cachoeirinha', -51.09, -29.95] }, bairros: { canoas: { igara: [-51.17, -29.9], niteroi: [-51.2, -29.95] }, cachoeirinha: {} } }
const ruas = [{ rua: 'Rua das Flores', numero: '120', cidade: 'Canoas', lon: -51.19, lat: -29.93 }]
const unidades = [['panvel farmacias', -51.171, -29.901], ['panvel', -51.21, -29.96], ['padaria aurora', -51.15, -29.91], ['parkshopping canoas', -51.16, -29.915], ['shopping praia de belas', -51.165, -29.925], ['vivara', -51.16, -29.915]]
const localizar = criarLocalizador(lugares, async () => ruas, unidades)
const vaga = (x) => localizar({ titulo: 'Caixa', empresa: 'Zeta', cidade: 'Canoas', descricao: '', ...x })

test('lê o endereço da descrição', () => {
  assert.deepEqual(enderecoNoTexto('Endereço: Av. Fernando Osório, 1069 - Centro, Pelotas'), { rua: 'Av. Fernando Osório', numero: '1069' })
  assert.deepEqual(enderecoNoTexto('Local de Trabalho: AV. SÃO BORJA, 2801 - FAZENDA'), { rua: 'AV. SÃO BORJA', numero: '2801' })
  assert.equal(enderecoNoTexto('Atuação em campo (na rua) focado em 2 metas'), null)
  assert.equal(bairroNoTexto('Loja no bairro Interlagos, em Caxias'), 'Interlagos')
})
test('endereço da descrição vale mais que tudo', async () => assert.equal((await vaga({ descricao: 'Local: Rua das Flores, 120' })).nivel, 'endereco'))
test('agência: não usa o endereço dela, só o que a descrição diz', async () => {
  assert.ok(ehAgencia('Adecco Brasil') && ehAgencia('GNX') && ehAgencia('Empresa confidencial')); assert.ok(!ehAgencia('Grupo Panvel') && !ehAgencia('WEG - Estágio'))
  const a = await vaga({ empresa: 'Adecco', rua: 'Rua das Flores', numero: '120' })
  assert.equal(a.nivel, 'cidade'); assert.equal(a.rua, '')
  const b = await vaga({ empresa: 'Adecco', descricao: 'Vaga para trabalhar em Cachoeirinha, turno da noite' })
  assert.equal(b.cidade, 'Cachoeirinha')
})
test('rede com várias lojas: só escolhe a loja se souber o bairro', async () => {
  assert.equal((await vaga({ empresa: 'Grupo Panvel' })).nivel, 'cidade')
  const l = await vaga({ empresa: 'Grupo Panvel', titulo: 'Atendente - Igara' })
  assert.equal(l.nivel, 'empresa'); assert.equal(l.lon, -51.171)
  assert.equal((await vaga({ empresa: 'Padaria Aurora' })).nivel, 'empresa')
})
test('limpa o cargo e acha a área', () => {
  const l = new Set(['lajeado', 'americano', 'canoas'])
  assert.equal(cargoDe('ATENDENTE DE RESTAURANTE ( AMERICANO - LAJEADO/RS)', l), 'Atendente de restaurante')
  assert.equal(cargoDe('Operador(a) Logístico I - Canoas', l), 'Operador logístico')
  assert.equal(cargoDe('|LOJAS YOUCOM| Consultor de Vendas (TEMPORÁRIO)', l, 'Lojas Youcom'), 'Consultor de vendas')
  assert.equal(areaDe('Operador de Empilhadeira'), 'Logística e estoque'); assert.equal(areaDe('Técnico de Enfermagem'), 'Saúde e farmácia')
})
test('não publica telefone nem e-mail da descrição', () => { const t = trecho('Envie currículo para ana@x.com ou (51) 99999-1234 até sexta'); assert.ok(!/@|99999/.test(t)) })
test('separa textos grudados', () => assert.equal(desgrudar('qualificaçõesSomos uma loja;Definir'), 'qualificações\nSomos uma loja;\nDefinir'))
test('lê a página da Sólides, com descrição em referência', () => {
  const corpo = 'Olá, ção', t = `1a:T${Buffer.byteLength(corpo).toString(16)},${corpo}5:["x",{"initialData":{"totalPages":1,"data":[{"id":1,"description":"$1a"}]}}]`
  assert.equal(lerSolides(`<script>self.__next_f.push([1,${JSON.stringify(t)}])</script>`).data[0].description, corpo)
  assert.equal(norm('São José'), 'sao jose')
})
test('campo da rua com o endereço inteiro', () => {
  assert.deepEqual(separarRua('Av. Dos Estados, 2405 - Anchieta - CEP: 90200-001 - Porto Alegre/RS'), { rua: 'Av. Dos Estados', numero: '2405' })
  assert.deepEqual(separarRua('Rodovia ERS 239', '7550'), { rua: 'Rodovia ERS 239', numero: '7550' })
})
test('shopping citado no título vale mais que a única loja mapeada', async () => {
  assert.equal((await vaga({ empresa: 'Vivara Lojas', titulo: 'Vendedor - Shopping Praia de Belas' })).lon, -51.165)
  assert.equal((await vaga({ empresa: 'Vivara Lojas', titulo: 'Vendedor - Shopping Desconhecido' })).nivel, 'cidade')
})
