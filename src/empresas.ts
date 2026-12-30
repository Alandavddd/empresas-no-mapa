// Regras sobre as empresas: nada de tela nem de rede aqui, para dar para testar.
export type Empresa = {
  id: string; nome: string; ramo: string; tipo: string; lon: number; lat: number
  endereco: string; cidade: string; telefones: string[]; email: string
  site: string; instagram: string; facebook: string; rede: boolean
}
export type Situacao = 'interesse' | 'contatada' | 'descartada'
/** O que você anotou sobre uma empresa. Vale mais que o cadastro do mapa. */
export type Marca = { empresa: Empresa; site?: boolean; instagram?: boolean; situacao?: Situacao; nota?: string }
export type Marcas = Record<string, Marca>
export type Escolha = 'tanto' | 'sem' | 'com'
export type Filtros = { site: Escolha; instagram: Escolha; telefone: boolean; semRedes: boolean; ramo: string | null }
export type Elemento = { type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> }

const AMENITIES = 'restaurant|cafe|bar|pub|fast_food|ice_cream|food_court|biergarten|nightclub|dentist|clinic|doctors|veterinary|pharmacy|driving_school|language_school|music_school|prep_school|kindergarten|car_wash|car_rental|fuel|events_venue|studio|childcare|internet_cafe|dancing_school|coworking_space'

export function consulta(lat: number, lon: number, raio: number, limite: number) {
  const a = `(around:${raio},${lat.toFixed(6)},${lon.toFixed(6)})[name]`
  return `[out:json][timeout:40];(nwr${a}[shop][shop!~"^(vacant|no)$"];nwr${a}[craft];` +
    `nwr${a}[office][office!~"^(government|association|ngo|political_party|religion|diplomatic|quango|union|vacant)$"];` +
    `nwr${a}[amenity~"^(${AMENITIES})$"];nwr${a}[leisure~"^(fitness_centre|sports_centre|dance|bowling_alley|escape_game)$"];` +
    `nwr${a}[tourism~"^(hotel|guest_house|hostel|motel|chalet|apartment)$"];nwr${a}[healthcare][healthcare!~"^(hospital|blood_donation)$"];);out tags center ${limite};`
}

const TIPOS: Record<string, [string, string]> = {}
const por = (ramo: string, tipos: Record<string, string>) => { for (const [k, v] of Object.entries(tipos)) TIPOS[k] = [ramo, v] }
por('Alimentação', { restaurant: 'Restaurante', cafe: 'Cafeteria', bar: 'Bar', pub: 'Bar', fast_food: 'Lanchonete', ice_cream: 'Sorveteria', food_court: 'Praça de alimentação', biergarten: 'Cervejaria', nightclub: 'Casa noturna', bakery: 'Padaria', butcher: 'Açougue', supermarket: 'Supermercado', convenience: 'Mercadinho', greengrocer: 'Hortifrúti', confectionery: 'Doceria', pastry: 'Confeitaria', beverages: 'Bebidas', alcohol: 'Bebidas', wine: 'Vinhos', deli: 'Delicatessen', chocolate: 'Chocolates', seafood: 'Peixaria', caterer: 'Bufê', coffee: 'Café' })
por('Beleza e estética', { hairdresser: 'Salão ou barbearia', beauty: 'Estética', cosmetics: 'Cosméticos', perfumery: 'Perfumaria', tattoo: 'Tatuagem', massage: 'Massagem', nail_salon: 'Manicure' })
por('Saúde', { dentist: 'Dentista', clinic: 'Clínica', doctors: 'Consultório', doctor: 'Consultório', pharmacy: 'Farmácia', chemist: 'Drogaria', optician: 'Ótica', physiotherapist: 'Fisioterapia', psychotherapist: 'Psicologia', laboratory: 'Laboratório', alternative: 'Terapias alternativas', medical_supply: 'Artigos médicos', herbalist: 'Produtos naturais', nutrition_supplements: 'Suplementos' })
por('Automotivo', { car_repair: 'Oficina mecânica', car: 'Revenda de carros', car_parts: 'Autopeças', tyres: 'Pneus', motorcycle: 'Motos', motorcycle_repair: 'Oficina de motos', car_wash: 'Lavagem de carros', car_rental: 'Aluguel de carros', fuel: 'Posto de combustível', bicycle: 'Bicicletaria' })
por('Casa e construção', { hardware: 'Ferragem', doityourself: 'Material de construção', furniture: 'Móveis', paint: 'Tintas', glaziery: 'Vidraçaria', carpenter: 'Marcenaria', electrician: 'Eletricista', plumber: 'Encanador', electrical: 'Material elétrico', interior_decoration: 'Decoração', garden_centre: 'Floricultura e jardim', florist: 'Floricultura', bathroom_furnishing: 'Banheiros', kitchen: 'Cozinhas', bed: 'Colchões', curtain: 'Cortinas', houseware: 'Utilidades', trade: 'Material de construção', metal_construction: 'Serralheria', locksmith: 'Chaveiro', gardener: 'Jardinagem', architect: 'Arquitetura', construction_company: 'Construtora' })
por('Animais', { pet: 'Pet shop', pet_grooming: 'Banho e tosa', veterinary: 'Veterinária' })
por('Ensino', { driving_school: 'Autoescola', language_school: 'Escola de idiomas', music_school: 'Escola de música', prep_school: 'Cursinho', kindergarten: 'Escola infantil', childcare: 'Creche', educational_institution: 'Ensino', dancing_school: 'Escola de dança' })
por('Esporte e lazer', { fitness_centre: 'Academia', sports_centre: 'Centro esportivo', dance: 'Dança', bowling_alley: 'Boliche', escape_game: 'Jogo de fuga', events_venue: 'Espaço de eventos', sports: 'Artigos esportivos', studio: 'Estúdio' })
por('Hospedagem', { hotel: 'Hotel', guest_house: 'Pousada', hostel: 'Hostel', motel: 'Motel', chalet: 'Chalé', apartment: 'Apartamento por temporada' })
por('Serviços', { lawyer: 'Advocacia', accountant: 'Contabilidade', estate_agent: 'Imobiliária', insurance: 'Seguros', company: 'Empresa', it: 'Informática', advertising_agency: 'Publicidade', travel_agency: 'Agência de viagens', travel_agent: 'Agência de viagens', laundry: 'Lavanderia', dry_cleaning: 'Lavanderia', tailor: 'Costura', dressmaker: 'Costura', photographer: 'Fotografia', photo: 'Fotografia', copyshop: 'Gráfica rápida', printer: 'Gráfica', funeral_directors: 'Funerária', coworking: 'Coworking', coworking_space: 'Coworking', internet_cafe: 'Lan house', financial: 'Serviços financeiros', shoemaker: 'Sapataria', shoe_repair: 'Conserto de calçados', electronics_repair: 'Assistência técnica', engineer: 'Engenharia', notary: 'Cartório', employment_agency: 'Recursos humanos', logistics: 'Logística' })
por('Lojas', { clothes: 'Roupas', shoes: 'Calçados', jewelry: 'Joalheria', electronics: 'Eletrônicos', mobile_phone: 'Celulares', computer: 'Informática', stationery: 'Papelaria', books: 'Livraria', toys: 'Brinquedos', gift: 'Presentes', variety_store: 'Loja de variedades', department_store: 'Loja de departamentos', mall: 'Shopping', kiosk: 'Banca ou quiosque', newsagent: 'Banca', second_hand: 'Brechó', fabric: 'Tecidos', bag: 'Bolsas', boutique: 'Butique', baby_goods: 'Artigos para bebês', party: 'Artigos para festas', music: 'Música', musical_instrument: 'Instrumentos musicais', lottery: 'Lotérica', tobacco: 'Tabacaria', watches: 'Relojoaria', craft: 'Artesanato', art: 'Arte', frame: 'Molduras', religion: 'Artigos religiosos', fishing: 'Pesca', wholesale: 'Atacado' })

function classificar(t: Record<string, string>): [string, string] {
  for (const k of ['shop', 'craft', 'amenity', 'healthcare', 'office', 'leisure', 'tourism']) {
    const achado = t[k] && TIPOS[t[k]]
    if (achado) return achado
  }
  if (t.healthcare) return ['Saúde', 'Saúde']
  if (t.shop) return ['Lojas', 'Loja']
  return ['Serviços', 'Serviço']
}

const partes = (v?: string) => (v ?? '').split(';').map((x) => x.trim()).filter(Boolean)

/** Só aceita endereço http(s): o cadastro é aberto e qualquer um pode escrever nele. */
export function endereco(v: string): string {
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(v) ? v : `https://${v}`)
    return /^https?:$/.test(u.protocol) && u.hostname.includes('.') ? u.href : ''
  } catch { return '' }
}
const dominio = (u: string, d: RegExp) => { try { return d.test(new URL(u).hostname) } catch { return false } }
const INSTA = /(^|\.)instagram\.com$/i, FACE = /(^|\.)(facebook\.com|fb\.com|fb\.me)$/i
/** Endereços que aparecem no campo "site" mas não são um site próprio. */
const NAO_SITE = /(^|\.)(wa\.me|whatsapp\.com|linktr\.ee|ifood\.com\.br|goo\.gl|google\.com|tiktok\.com|youtube\.com|twitter\.com|x\.com)$/i

export function presenca(t: Record<string, string>) {
  const links = [t.website, t['contact:website'], t.url, t['contact:url']].flatMap(partes).map(endereco).filter(Boolean)
  const perfil = (v: string | undefined, base: string) => {
    const p = partes(v)[0]
    if (!p) return ''
    return /[/.]com|^https?:/i.test(p) ? endereco(p) : `${base}${encodeURIComponent(p.replace(/^@/, ''))}`
  }
  return {
    site: links.find((l) => !dominio(l, INSTA) && !dominio(l, FACE) && !dominio(l, NAO_SITE)) ?? '',
    instagram: perfil(t['contact:instagram'] ?? t.instagram, 'https://www.instagram.com/') || (links.find((l) => dominio(l, INSTA)) ?? ''),
    facebook: perfil(t['contact:facebook'] ?? t.facebook, 'https://www.facebook.com/') || (links.find((l) => dominio(l, FACE)) ?? ''),
  }
}

export function ler(e: Elemento, cidade: string): Empresa | null {
  const t = e.tags ?? {}
  const lat = e.lat ?? e.center?.lat, lon = e.lon ?? e.center?.lon
  if (!t.name || lat === undefined || lon === undefined) return null
  const [ramo, tipo] = classificar(t)
  return {
    id: `${e.type}/${e.id}`, nome: t.name, ramo, tipo, lat, lon,
    endereco: [[t['addr:street'], t['addr:housenumber']].filter(Boolean).join(', '), t['addr:suburb']].filter(Boolean).join(' · '),
    cidade: t['addr:city'] ?? cidade,
    telefones: [...new Set([t.phone, t['contact:phone'], t['contact:mobile'], t.mobile, t['contact:whatsapp']].flatMap(partes).map(telefone).filter(Boolean))],
    email: partes(t.email ?? t['contact:email'])[0] ?? '',
    ...presenca(t),
    rede: !!(t.brand || t['brand:wikidata']),
  }
}

/** Número brasileiro sem o 55: "(51) 99999-0000". Fora do padrão, volta como veio. */
export function telefone(v: string): string {
  let d = v.replace(/\D/g, '')
  if (d.startsWith('55') && d.length >= 12) d = d.slice(2)
  if (d.startsWith('0') && (d.length === 11 || d.length === 12) && !/^0[3589]00/.test(d)) d = d.slice(1)
  if (d.length === 11 && d[2] === '9') return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
  if (d.length === 10 && d[0] !== '0') return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return v.trim()
}
export const celular = (e: Empresa) => e.telefones.find((t) => /^\(\d\d\) 9\d{4}-\d{4}$/.test(t))
export const temSite = (e: Empresa, m?: Marca) => m?.site ?? !!e.site
export const temInstagram = (e: Empresa, m?: Marca) => m?.instagram ?? !!e.instagram

const bate = (escolha: Escolha, tem: boolean) => escolha === 'tanto' || (escolha === 'com') === tem
export function passa(e: Empresa, f: Filtros, m?: Marca, ignorarRamo = false) {
  return m?.situacao !== 'descartada' && bate(f.site, temSite(e, m)) && bate(f.instagram, temInstagram(e, m)) &&
    (!f.telefone || e.telefones.length > 0) && (!f.semRedes || !e.rede) && (ignorarRamo || !f.ramo || e.ramo === f.ramo)
}

export const SITUACOES: Record<Situacao, string> = { interesse: 'Interesse', contatada: 'Contatada', descartada: 'Descartada' }

export function planilha(lista: Empresa[], marcas: Marcas): string {
  const simNao = (tem: boolean, conferido: boolean) => `${tem ? 'Sim' : 'Não'}${conferido ? ' (conferido)' : tem ? '' : ' (falta conferir)'}`
  const linhas = lista.map((e) => {
    const m = marcas[e.id]
    return [e.nome, e.tipo, e.telefones.join(' / '), e.email, e.endereco, e.cidade, simNao(temSite(e, m), m?.site !== undefined),
      simNao(temInstagram(e, m), m?.instagram !== undefined), m?.situacao ? SITUACOES[m.situacao] : '', m?.nota ?? '',
      `https://www.openstreetmap.org/${e.id}`]
  })
  // O apóstrofo impede que o Excel execute um nome que comece como fórmula.
  const celula = (v: string) => `"${(/^[=+\-@\t\r]/.test(v) ? `'${v}` : v).replaceAll('"', '""')}"`
  return '\uFEFF' + [['Empresa', 'Tipo', 'Telefone', 'E-mail', 'Endereço', 'Cidade', 'Tem site', 'Tem Instagram', 'Situação', 'Anotação', 'Cadastro'], ...linhas]
    .map((l) => l.map(celula).join(';')).join('\r\n')
}
