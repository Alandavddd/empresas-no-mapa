// Onde fica o emprego. Do mais certo para o menos: endereço da vaga > unidade da empresa > bairro > só a cidade.
import { bairroNoTexto, chavesEmpresa, cidadeNoTexto, ehAgencia, enderecoNoTexto, noTitulo, norm, separarRua } from './texto.mjs'

const km = (a, b) => Math.hypot((a[0] - b[0]) * 96.4, (a[1] - b[1]) * 111.3)
const VIAS = /^(rua|r|avenida|av|rodovia|rod|estrada|estr|travessa|trav|alameda|praca|doutor|dr|professor|prof|general|gen|coronel|cel|presidente|pres|marechal|mal|senador|sen|de|da|do|dos|das|e)$/
const miolo = (r) => norm(r).split(' ').filter((p) => p.length > 1 && !VIAS.test(p))

/**
 * @param lugares cidades e bairros do RS
 * @param procurarRua (rua, numero, cidade) => resultados do Nominatim
 * @param unidades empresas do mapa: [nome normalizado, lon, lat]
 */
export function criarLocalizador(lugares, procurarRua, unidades) {
  const nomesCidades = new Set(Object.keys(lugares.cidades))
  const centro = (c) => lugares.cidades[c]?.slice(1)
  // Cada empresa do mapa entra na cidade cuja sede está mais perto.
  const porCidade = new Map(), sedes = Object.entries(lugares.cidades).map(([c, [, ...p]]) => [c, p])
  for (const [nome, ...p] of unidades) {
    let melhor = '', d = 25
    for (const [c, q] of sedes) { const x = km(p, q); if (x < d) { d = x; melhor = c } }
    if (melhor) porCidade.set(melhor, [...(porCidade.get(melhor) ?? []), { nome: nome.split(' '), p }])
  }

  async function porRua(rua, numero, c) {
    const alvo = miolo(rua); if (!alvo.length) return null
    const r = (await procurarRua(rua, numero, lugares.cidades[c][0])).filter((f) => {
      const nome = miolo(f.rua)
      return norm(f.cidade) === c && nome.length && alvo.at(-1) === nome.at(-1) && alvo.filter((p) => nome.includes(p)).length >= Math.min(2, alvo.length)
    })
    const certo = numero && r.find((x) => x.numero === numero), f = certo || r[0]
    return f && { p: [f.lon, f.lat], nivel: certo ? 'endereco' : 'rua' }
  }
  function porEmpresa(empresa, c, pBairro) {
    const ch = chavesEmpresa(empresa); if (!ch.length || ch.join('').length < 4) return null
    const r = (porCidade.get(c) ?? []).filter(({ nome }) => ch.every((x) => nome.includes(x)) && nome.indexOf(ch[0]) <= 2).map((x) => x.p)
    if (!r.length) return null
    if (r.every((p) => km(p, r[0]) < 0.25)) return { p: r[0], nivel: 'empresa' }
    if (!pBairro) return null // várias unidades e a vaga não diz qual
    const perto = r.map((p) => [km(p, pBairro), p]).sort((a, b) => a[0] - b[0])
    return perto[0][0] < 1.2 ? { p: perto[0][1], nivel: 'empresa' } : null
  }

  /** "Vendedor - Shopping Praia de Belas": null se o título não cita shopping; false se cita e não dá para saber qual. */
  function porShopping(titulo, c) {
    const t = norm(titulo).split(' ')
    if (!t.some((p) => /shopping$|^bourbon$|^iguatemi$/.test(p))) return null
    // "BarraShoppingSul" e "Barra Shopping Sul" são o mesmo lugar.
    const junta = (ps) => ps.filter((x) => !c.split(' ').includes(x)).join('')
    const achados = (porCidade.get(c) ?? []).filter(({ nome }) => nome.some((p) => /shopping$|^bourbon$|^iguatemi$/.test(p)) && nome.length < 7)
      .map(({ nome, p }) => ({ p, chaves: nome.filter((x) => x.length > 2 && !/^(shopping|center|centro|city|das|dos|porto|alegre)$/.test(x) && !c.split(' ').includes(x)), junto: junta(nome) }))
      .filter(({ chaves, junto }) => (chaves.some((x) => x.length > 4) && chaves.every((x) => t.includes(x))) || (junto.length > 11 && junta(t).includes(junto))).sort((a, b) => b.chaves.length - a.chaves.length)
    const bons = achados.filter((a) => a.chaves.length === achados[0].chaves.length)
    return bons.length && bons.every((a) => km(a.p, bons[0].p) < 0.4) ? { p: bons[0].p, nivel: 'empresa' } : false
  }

  return async function localizar(v) {
    const agencia = ehAgencia(v.empresa), txt = `${v.titulo}\n${v.descricao}`
    let c = norm(v.cidade)
    const outra = noTitulo(v.titulo, nomesCidades) || (agencia ? cidadeNoTexto(txt, nomesCidades) : '')
    if (outra) c = outra
    if (!centro(c)) return null
    const bairros = lugares.bairros[c] ?? {}, nomes = new Set(Object.keys(bairros).filter((b) => b.length > 3 && b !== c))
    const doTexto = enderecoNoTexto(v.descricao)
    const bTexto = [norm(bairroNoTexto(txt))].flatMap((b) => { const p = b.split(' '); return p.map((_, i) => p.slice(0, p.length - i).join(' ')) }).find((b) => bairros[b]) ?? noTitulo(v.titulo, nomes)
    // O endereço cadastrado por uma agência é o dela, não o do emprego: só vale o que a descrição disser.
    const bairro = bTexto || (!agencia && !outra && bairros[norm(v.bairro)] ? norm(v.bairro) : '')
    const pB = bairros[bairro]
    const pronto = (achado, rua = '') => {
      const [nome] = lugares.cidades[c]
      const nb = pB?.[2] ?? ''
      const original = norm(v.bairro) === bairro ? v.bairro : nb
      return { cidade: nome, bairro: original ?? '', rua, lon: achado.p[0], lat: achado.p[1], nivel: achado.nivel, agencia }
    }
    const valido = (a) => a && km(a.p, centro(c)) < 45 ? a : null
    if (doTexto) { const a = valido(await porRua(doTexto.rua, doTexto.numero, c)); if (a) return pronto(a, [doTexto.rua, doTexto.numero].filter(Boolean).join(', ')) }
    if (!agencia && !outra) {
      const e = separarRua(v.rua ?? '', v.numero), rua = [e.rua, e.numero].filter(Boolean).join(', ')
      // Coordenada longe da sede costuma ser da matriz, em outra cidade.
      if (v.lat && v.lon && e.rua && km([v.lon, v.lat], centro(c)) < 18) return pronto({ p: [v.lon, v.lat], nivel: 'endereco' }, rua)
      if (e.rua) { const a = valido(await porRua(e.rua, e.numero, c)); if (a) return pronto(a, rua) }
    }
    const shopping = porShopping(v.titulo, c)
    if (shopping) return pronto(shopping)
    if (!agencia && shopping === null) { const a = valido(porEmpresa(v.empresa, c, pB)); if (a) return pronto(a) }
    // Endereço informado, mas que o mapa não conhece (rodovia, rua nova): vai escrito na ficha mesmo assim.
    const escrito = doTexto ?? (!agencia && !outra && v.rua ? separarRua(v.rua, v.numero) : null)
    return pronto(pB ? { p: pB, nivel: 'bairro' } : { p: centro(c), nivel: 'cidade' }, escrito ? [escrito.rua, escrito.numero].filter(Boolean).join(', ') : '')
  }
}
