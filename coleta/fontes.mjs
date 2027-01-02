// De onde vêm as vagas. Só páginas públicas que aceitam robôs (robots.txt), devagar e com link para o original.
import { desgrudar, limpar } from './texto.mjs'

const CABECALHO = { 'user-agent': 'Mozilla/5.0 (compatible; coletor-de-vagas/1.0)' }
export const esperar = (ms) => new Promise((r) => setTimeout(r, ms))
export async function baixar(url, opcoes = {}, tentativas = 3) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url, { headers: CABECALHO, signal: AbortSignal.timeout(40_000), ...opcoes })
      if (!r.ok) throw Object.assign(new Error(`${r.status} em ${url.slice(0, 120)}`), { status: r.status })
      return await r.text()
    } catch (e) { if (i >= tentativas) throw e; await esperar(e.status === 429 ? 15_000 : 1500 * i) }
  }
}
export async function emParalelo(itens, n, f) {
  const saida = Array(itens.length); let i = 0
  await Promise.all(Array.from({ length: n }, async () => { while (i < itens.length) { const k = i++; saida[k] = await f(itens[k], k) } }))
  return saida
}

const TIPO_GUPY = { effective: 'CLT', talent_pool: 'Banco de talentos', internship: 'Estágio', apprentice: 'Aprendiz', temporary: 'Temporário', trainee: 'Trainee', intermittent: 'Intermitente', lecturer: 'CLT' }
export async function gupy() {
  const achadas = new Map()
  for (let n = 1; n < 900; n += 8) {
    const paginas = await emParalelo(Array.from({ length: 8 }, (_, i) => n + i), 4, async (p) => {
      const h = await baixar(`https://portal.gupy.io/job-search/state=Rio%20Grande%20do%20Sul&page=${p}`)
      return JSON.parse(/__NEXT_DATA__"[^>]*>(.*?)<\/script>/s.exec(h)[1]).props.pageProps.initialJobList.data
    })
    for (const v of paginas.flat()) if (v.state === 'Rio Grande do Sul') achadas.set(v.id, v)
    if (paginas.some((p) => !p.length)) break
  }
  return [...achadas.values()].map((v) => ({
    id: `g${v.id}`, fonte: 'Gupy', titulo: v.name.trim(), empresa: v.careerPageName.trim(), cidade: v.city, descricao: desgrudar(limpar(v.description)),
    url: v.jobUrl, data: v.publishedDate.slice(0, 10), modo: v.workplaceType === 'hybrid' ? 'Híbrido' : v.workplaceType === 'remote' ? 'Remoto' : 'Presencial',
    contrato: TIPO_GUPY[v.type.replace('vacancy_type_', '')] ?? 'PJ ou autônomo',
  }))
}

/** O texto da página vem em linhas "id:conteúdo"; descrições longas são referências "$id" a linhas de texto. */
export function lerSolides(html) {
  const t = [...html.matchAll(/self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g)].map((m) => JSON.parse(m[1])).join('')
  const textos = new Map(), b = Buffer.from(t)
  for (const m of t.matchAll(/(?:^|\n|[^\w$])([0-9a-f]{1,4}):T([0-9a-f]+),/g)) {
    const ini = Buffer.byteLength(t.slice(0, m.index + m[0].length))
    textos.set(`$${m[1]}`, b.subarray(ini, ini + parseInt(m[2], 16)).toString())
  }
  const i = t.indexOf('"initialData":') + 14
  if (i < 14) throw new Error('a página da Sólides mudou de formato')
  let fundo = 0, aspas = false, f = i
  for (; f < t.length; f++) {
    const c = t[f]
    if (aspas) { if (c === '\\') f++; else if (c === '"') aspas = false } else if (c === '"') aspas = true
    else if (c === '{') fundo++; else if (c === '}' && !--fundo) break
  }
  const j = JSON.parse(t.slice(i, f + 1))
  for (const v of j.data) if (/^\$[0-9a-f]+$/.test(v.description ?? '')) v.description = textos.get(v.description) ?? ''
  return j
}
export async function solides() {
  const pagina = async (n) => lerSolides(await baixar(`https://vagas.solides.com.br/vagas/todas/RS?page=${n}`))
  const um = await pagina(1)
  const resto = await emParalelo(Array.from({ length: um.totalPages - 1 }, (_, i) => i + 2), 4, pagina)
  const achadas = new Map([um, ...resto].flatMap((p) => p.data).filter((v) => v.state?.code === 'RS' && !v.isHiddenJob).map((v) => [v.id, v]))
  return [...achadas.values()].map((v) => {
    const e = v.address ?? {}, c = v.recruitmentContractType?.map((x) => x.name).join(' ') ?? ''
    const s = v.salary?.showRangeToApplicant && v.salary.initialRange ? [v.salary.initialRange, v.salary.finalRange].filter(Boolean) : []
    return {
      id: `s${v.id}`, fonte: 'Sólides', titulo: v.title.trim(), empresa: v.companyName.trim(), cidade: v.city?.name ?? '', descricao: limpar(v.description),
      url: v.redirectLink, data: (v.createdAt ?? '').slice(0, 10), modo: v.homeOffice || /remoto/i.test(v.jobType) ? 'Remoto' : /h[ií]brido/i.test(v.jobType) ? 'Híbrido' : 'Presencial',
      contrato: /est[aá]gio/i.test(c) ? 'Estágio' : /aprendiz/i.test(c) ? 'Aprendiz' : /tempor/i.test(c) ? 'Temporário' : /pj|aut[oô]nomo|freela/i.test(c) ? 'PJ ou autônomo' : /banco de talentos/i.test(v.title) ? 'Banco de talentos' : 'CLT',
      salario: s, rua: e.streetAddress ?? '', numero: e.number ?? '', bairro: e.neighborhood ?? '', lat: Number(e.latitude) || 0, lon: Number(e.longitude) || 0,
    }
  })
}
