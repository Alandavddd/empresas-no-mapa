// Leitura do texto das vagas: nada de rede aqui, para dar para testar.
export const norm = (s) => (s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

const ENT = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", '#39': "'" }
export const limpar = (h) => (h ?? '')
  .replace(/<br\s*\/?>|<\/(p|li|h\d|div|ul|ol|tr)>/gi, '\n').replace(/<[^>]+>/g, '')
  .replace(/&(#?\w+);/g, (t, e) => ENT[e] ?? (/^#\d+$/.test(e) ? String.fromCodePoint(Number(e.slice(1))) : t))
  .replace(/[\u200b\ufeff]/g, '').replace(/[ \t\u00a0]+/g, ' ').replace(/ ?\n[\n ]*/g, '\n').trim()

/** A Gupy junta as partes sem quebra de linha: "...qualificaçõesSomos", "...servidores;Definir". */
export const desgrudar = (t) => t.replace(/([;.!?:)])(?=\p{Lu}[\p{Ll} ])/gu, '$1\n').replace(/(\p{Ll}{4})(?=\p{Lu}[\p{Ll} ])/gu, '$1\n').replace(/\b(RS)(?=\p{Lu}\p{Ll})/gu, '$1\n')

/** Quem anuncia é agência, consultoria de RH ou empresa oculta: o endereço do anunciante não é o do emprego. */
const AGENCIA = /\b(adecco|gnx|randstad|manpower(group)?|luandre|gi group|employer|kelly services|michael page|robert half|hays|ciee|iel|metta|headhunters?|recrutamento|recrutadora|recursos humanos|gestao de (pessoas|carreiras|talentos)|selecao|empregos?|rh|outsourcing|terceirizac(ao|oes)|terceirizados|mao de obra|trabalho temporario)\b|\btalent(os?)?\b.*\b(consultoria|assessoria|gestao)\b/
export const ehConfidencial = (nome) => /\bconfidencial\b/.test(norm(nome))
export const ehAgencia = (nome) => ehConfidencial(nome) || AGENCIA.test(norm(nome))

const P = "\\p{Lu}[\\p{L}\\d.'ºª-]*", LIGA = '(?:d[aeo]s?|e|del|von|van)'
const NOME = `(?:${LIGA} )?(?:${P}|\\d{1,2}(?= d[eo] ))(?: (?:${LIGA} )?${P}){0,6}?`
const VIA = '(?:RUA|Rua|rua|R\\.|AVENIDA|Avenida|avenida|AV\\.?|Av\\.?|av\\.|RODOVIA|Rodovia|ROD\\.?|Rod\\.?|ESTRADA|Estrada|TRAVESSA|Travessa|ALAMEDA|Alameda|PRAÇA|Praça)'
const COM_NUMERO = new RegExp(`(?<![\\p{L}\\d])(${VIA})\\s*(${NOME})\\s*(?:,|-|–|\\s)\\s*(?:[nN](?:[º°.o]|úmero)*\\s*:?\\s*)?(\\d{1,5})(?![\\d/%hH])`, 'u')
const COM_ROTULO = new RegExp(`(?:[Ee]ndereço|ENDEREÇO|[Ll]ocal(?: de trabalho| da vaga)?|LOCAL(?: DE TRABALHO)?|[Ll]ocalização)\\s*:?[^\\n]{0,40}?(?<![\\p{L}])(${VIA})\\s*(${NOME})(?=[,;.\\n]| -| –|$)`, 'u')
const BAIRRO = new RegExp(`(?:[Bb]airro|BAIRRO)\\s*:?\\s*(${P}(?: (?:${LIGA} )?${P}){0,3})`, 'u')

export function enderecoNoTexto(t) {
  const n = COM_NUMERO.exec(t)
  if (n) return { rua: `${n[1]} ${n[2]}`.trim(), numero: n[3] }
  const r = COM_ROTULO.exec(t)
  return r ? { rua: `${r[1]} ${r[2]}`.trim(), numero: '' } : null
}
/** "Av. dos Estados, 2405 - Anchieta - CEP..." digitado inteiro no campo da rua: fica só a rua e o número. */
export function separarRua(rua, numero = '') {
  const inteiro = COM_NUMERO.exec(rua)
  if (inteiro && (/,/.test(rua) || !/\d/.test(numero ?? ''))) return { rua: `${inteiro[1]} ${inteiro[2]}`.trim(), numero: inteiro[3] }
  return { rua: rua.split(/,| - |\(| n[º°]/i)[0].replace(/\s+/g, ' ').trim(), numero: String(numero ?? '').match(/\d+/)?.[0] ?? '' }
}
export const bairroNoTexto = (t) => BAIRRO.exec(t)?.[1]?.replace(/[.,-]+$/, '') ?? ''

const pedacos = (t) => t.split(/\s*[|–—/()[\],:]\s*|\s+-\s*|\s*-\s+/).map((x) => x.trim()).filter(Boolean)
/** Bairro ou cidade que aparecem sozinhos num pedaço do título: "Caixa - Canudos | Novo Hamburgo/RS". */
export const noTitulo = (titulo, nomes) => pedacos(titulo).map(norm).find((p) => nomes.has(p)) ?? ''

/** "trabalhar em Cachoeirinha", "local: Canoas/RS". */
export function cidadeNoTexto(t, cidades) {
  const re = /(?:trabalhar|atuar|atua[çc][ãa]o|vagas?|local(?: de trabalho| da vaga)?|cidade|unidade|localizad[ao])\s*(?:em|na cidade de|no munic[ií]pio de|:)\s*([^\n.,;:()/|-]{4,40})/giu
  for (const m of t.matchAll(re)) {
    const p = norm(m[1]).split(' ')
    for (let n = Math.min(5, p.length); n; n--) { const c = p.slice(0, n).join(' '); if (cidades.has(c)) return c }
  }
  return ''
}

const RUIDO = /^(rs|sc|pr|pcd|pp|clt|pj|n|m|f|h|afirmativa.*|exclusiv.*|vaga.*|tempor.*|efetiv.*|urgente|noturno|diurno|noite|tarde|manha|turno.*|escala.*|loja.*|filial.*|unidade.*|regiao.*|hibrido|presencial|remoto|banco de talentos|inicio imediato|[\d x]+|\d+.*|cod.*|ref.*)$/
/** O cargo sem cidade, código, turno nem "(a)", para juntar vagas iguais. */
export function cargoDe(titulo, lugares, empresa = '') {
  const daEmpresa = new Set(norm(empresa).split(' '))
  const t = titulo.replace(/\((?:a|o|as|os|e|es|ora|ra|a\/o|o\/a)\)/gi, '').replace(/\/(?:a|as|ora)\b/gi, '')
  const p = pedacos(t.replace(/^\W+/, '')).filter((x) => { const n = norm(x); return n.length > 3 && !RUIDO.test(n) && !lugares.has(n) && !lugares.has(n.replace(/ rs$/, '')) && !n.split(' ').every((w) => daEmpresa.has(w)) })
  const nome = (p.find((x) => !/^banco de /i.test(x)) ?? p[0] ?? titulo).replace(/\s+/g, ' ').replace(/\s*(\bescala\s*)?\b\d{1,2}\s?x\s?\d{1,2}\b.*$/i, '').replace(/\s+(jr|j[úu]nior|pl|pleno|sr|s[êe]nior|i{1,3}|iv|v)\.?$/i, '').trim()
  const baixo = nome.toLowerCase().replace(/(^|\s)(ti|rh|sdr|cnc|sap|pcp|cad|uti|ux|ui|erp|crm|bi|qa)(?=\s|$)/g, (x) => x.toUpperCase())
  return baixo.charAt(0).toUpperCase() + baixo.slice(1)
}

/** TÍTULO TODO EM MAIÚSCULAS fica ilegível na lista: só a primeira letra de cada palavra. */
export function tituloLegivel(t) {
  const letras = t.match(/\p{L}/gu) ?? [], altas = letras.filter((c) => c !== c.toLowerCase())
  if (altas.length < letras.length * 0.7) return t.replace(/\s+/g, ' ').replace(/\( /g, '(')
  return t.toLowerCase().replace(/(^|[^\p{L}\d])(\p{L}+)/gu, (_, a, p) => a + (/^(d[aeo]s?|e|em|para|com|o|a|no|na)$/.test(p) && a === ' ' ? p : /^(rs|sc|pcd|pcp|cnc|ti|rh|poa|sdr|clt|pj|flv|i{1,3}|iv)$/.test(p) ? p.toUpperCase() : p[0].toUpperCase() + p.slice(1))).replace(/\s+/g, ' ').replace(/\( /g, '(')
}

// A primeira regra que bater vale; as mais específicas vêm antes.
const AREAS = [
  ['Estágio e aprendiz', /\b(estagi\w*|aprendiz\w*|trainee)\b/],
  ['Saúde e farmácia', /\b(enferm\w*|medic[oa]s?|farmac\w*|fisioterap\w*|nutricion\w*|psicolog\w*|dentista|odontolog\w*|saude|radiolog\w*|biomedic\w*|cuidador\w*|hospital\w*|fonoaudio\w*|ortodont\w*|neurolog\w*|cardiolog\w*|\w+ologista|bucal|laborator\w*|veterinar\w*|coletador\w*)\b/],
  ['Tecnologia', /\b(desenvolvedor\w*|developer|programador\w* (web|java|php|net|front|back|de sistemas)|software|dados|data|ti|devops|sistemas|infraestrutura de ti|suporte tecnico|suporte de ti|help ?desk|redes|ux|ui|cloud|qa|ciberseguranca|seguranca da informacao|front ?end|back ?end|full ?stack|scrum|n[123])\b/],
  ['Educação', /\b(professor\w*|docente|tutor\w*|pedagog\w*|educador\w*|instrutor\w*|monitor\w*|escolar|ensino|psicopedagog\w*|inspetor\w* de alunos|recreacion\w*|interprete de libras|pedagogic\w*)\b/],
  ['Transporte e motorista', /\b(motoristas?|motoboy|entregador\w*|carreteiro|caminh\w*|motociclista|cobrador\w*|condutor\w*)\b/],
  ['Logística e estoque', /\b(logistic\w*|estoqu\w*|almoxarif\w*|expedic\w*|deposito|empilhad\w*|separador\w*|conferente|carga|descarga|armaz\w*|recebimento|distribuicao|inventario|movimentador\w*|abastecedor\w*|carregamento|carregador\w*|cd)\b/],
  ['Manutenção e técnica', /\b(manutenc\w*|mecanic\w*|eletric\w*|eletromecan\w*|eletrotec\w*|eletronic\w*|refrigerac\w*|instalador\w*|telecom\w*|tecnic[oa] de campo|lubrificador\w*|automacao|caldeir\w*|cabista|fibra|emendador\w*|ativacao|instalac\w*|reparador\w*|auxiliar tecnic\w*|auto center|pecas|borrach\w*|chapeador\w*|polidor\w*)\b/],
  ['Construção', /\b(pedreir\w*|servente|obras?|construc\w*|pintor\w*|carpinteir\w*|armador\w*|mestre de obras|engenheir\w* civil|edificac\w*|azulejista|gesseiro|topograf\w*)\b/],
  ['Alimentação e hotelaria', /\b(cozinh\w*|garcom|garconete|garcons|padeir\w*|confeiteir\w*|acougue\w*|churrasqueir\w*|chapeiro|lancheria|restaurante|barista|bartender|copeir\w*|nutricao|camareir\w*|hotel\w*|hosped\w*|padaria|alimentacao|pizzaiolo|salao|cumim|maitre|merend\w*|steward|alimentos e bebidas|sushi\w*|saladeir\w*|governanta|mensageiro|recepcionista de hotel)\b/],
  ['Limpeza, portaria e segurança', /\b(limpeza|higieniza\w*|zelador\w*|porteir\w*|portaria|vigi\w*|servicos gerais|faxineir\w*|jardin\w*|lavander\w*|seguranca (patrimonial|privada)|bombeiro|conservacao|camareir\w*)\b/],
  ['Indústria e produção', /\b(produc\w*|industri\w*|maquinas?|operador\w* de (maquina|produc|cnc|torno|prensa|injetora|extrusora|utilidades)\w*|torneir\w*|soldador\w*|montador\w*|cnc|fabric\w*|usinagem|costur\w*|calcad\w*|metalurg\w*|embalador\w*|ferramenteir\w*|qualidade|prensa|injetora|processos?|operacional|operacoes|pcp|marceneir\w*|moveleir\w*|abate|frigorif\w*|montagem|engenh\w*|projetista|inspetor\w* de (materiais|qualidade)|seguranca do trabalho|tecnic[oa] de seguranca|meio ambiente|ambiental|saneamento|ete|eta|agro\w*|agricol\w*|safrista|graos|fusor|utilidades)\b/],
  ['Atendimento e vendas', /\b(vend\w*|comerci\w*|atend\w*|caixa|loja|balconista|promotor\w*|repositor\w*|televend\w*|telemarketing|call ?center|negocios|sdr|closer|representante|consultor\w*|fiscal de loja|recepcion\w*|cliente\w*|crediario|cobranca|relacionamento|varejo|sucesso do cliente|customer|sales|empacotador\w*|supridor\w*|operador\w* de (flv|frios|perecive\w*|hortifruti)|frentista|crediarista|executiv\w*|divulgador\w*|corretor\w*|propagandista|merchandis\w*|expansao|telefonista|recepcao|contas|key account|farmer|hunter|trocas|gerente de (unidade|filial)|agente de viagens)\b/],
  ['Administrativo e financeiro', /\b(administra\w*|financ\w*|contab\w*|contador\w*|fiscal|escritorio|secretari\w*|faturamento|compras|comprador\w*|controladoria|tesouraria|jurid\w*|advogad\w*|auditor\w*|assistente|analista|credito|bancari\w*|recursos humanos|rh|departamento pessoal|recrut\w*|gente|marketing|comunicacao|design\w*|social media|suprimentos|buyer|faturista|agencia|investimentos|compliance|garantista|administ\w*|admnist\w*|projetos|dho|diretor de arte|credit\w*|seguros|coordenador\w*|supervisor\w*|gerente)\b/],
]
export const areaDe = (titulo) => { const n = norm(titulo); return AREAS.find(([, r]) => r.test(n))?.[0] ?? 'Outras' }

export const semLtda = (n) => n.replace(/\b(ltda|s\/?a|s\.a\.?|eireli|epp|me|s\/s)\b\.?/gi, '').replace(/[\s.,-]+$/, '').replace(/\s+/g, ' ').trim()
const GENERICO = new Set('grupo lojas loja vagas vaga venha ser oficial carreiras oportunidades rede supermercado supermercados super hospital farmacias farmacia farmaceuticos hoteis hotel restaurante restaurantes industria comercio comercial distribuidora servicos de da do das dos e em para rs brasil telecomunicacoes concessionarias empreendimentos imobiliarios veiculos alimentos utilidades domesticas junte nossa equipe trabalhe conosco nos no na a o ecossistema sul porto alegre'.split(' '))
/** Palavras que identificam a empresa, para procurar a unidade dela no mapa. */
export const chavesEmpresa = (nome) => norm(semLtda(nome.split(/ [-–|] /)[0])).split(' ').filter((p) => p.length > 2 && !GENERICO.has(p)).slice(0, 2)

export function trecho(t) {
  const corpo = t.split(/responsabilidades e atribui[çc][õo]es|principais atividades|atividades:|responsabilidades:?|descri[çc][ãa]o:?/i)[1] ?? t
  const s = (corpo.trim().length > 60 ? corpo : t).replace(/\s+/g, ' ').replace(/^[\s:•✅-]+/, '')
    .replace(/[\w.+-]+@[\w.-]+/g, '').replace(/\(?\d{2}\)?\s?9?\d{4}[-\s]?\d{4}/g, '')
  return s.length > 220 ? `${s.slice(0, 220).replace(/\s+\S*$/, '')}…` : s
}
