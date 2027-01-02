import { useEffect, useMemo, useRef, useState } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { Command } from 'cmdk'
import { ArrowLeft, Bookmark, BriefcaseBusiness, Building2, CircleAlert, ExternalLink, Layers, LocateFixed, Map as MapaIcone, MapPin, Search, Sparkles, X } from 'lucide-react'
import { useEstado } from './estado'
import { useVagas, useVisiveis } from './estadoVagas'
import { Segmentos, Vazio, num } from './comuns'
import { SEM_FILTRO, classeVaga, norm, quando, sugerir, type Chip, type Nivel, type Vaga } from './vagas'

export function BuscaVagas() {
  const { f, filtrar, por } = useVagas()
  const { indice } = useVisiveis()
  const [aberta, setAberta] = useState(false)
  const caixa = useRef<HTMLDivElement>(null), campo = useRef<HTMLInputElement>(null)
  const s = useMemo(() => (aberta ? sugerir(f.texto, indice, f) : null), [aberta, f, indice])
  useEffect(() => {
    const fora = (e: PointerEvent) => { if (!caixa.current?.contains(e.target as Node)) setAberta(false) }
    const atalho = (e: KeyboardEvent) => { if (e.key === '/' && !/INPUT|TEXTAREA/.test((e.target as HTMLElement).tagName)) { e.preventDefault(); campo.current?.focus() } }
    addEventListener('pointerdown', fora); addEventListener('keydown', atalho)
    return () => { removeEventListener('pointerdown', fora); removeEventListener('keydown', atalho) }
  }, [])
  const fim = () => { setAberta(false); campo.current?.blur() }
  const chip = (tipo: Chip['tipo'], valor: string) => { por({ tipo, valor }); fim() }
  const q = f.texto.trim()
  const item = (chave: string, icone: React.ReactNode, nome: string, n: number, aoEscolher: () => void) => (
    <Command.Item key={chave} value={chave} onSelect={aoEscolher}>{icone}<span><b>{nome}</b></span><em>{num(n)}</em></Command.Item>
  )
  return (
    <Command ref={caixa} className="busca painel" shouldFilter={false} loop onKeyDown={(e) => { if (e.key === 'Escape') fim() }}>
      <div className="busca-campo">
        <Search aria-hidden />
        <Command.Input ref={campo} value={f.texto} onValueChange={(texto) => { filtrar({ texto }); setAberta(true) }} onFocus={() => setAberta(true)}
          placeholder="Cargo, empresa ou cidade" aria-label="Buscar vaga por cargo, empresa ou cidade" />
        {f.texto ? <button className="icone" onClick={() => { filtrar({ texto: '' }); campo.current?.focus() }} aria-label="Limpar busca"><X /></button> : <kbd>/</kbd>}
      </div>
      {s && indice.vagas.length > 0 && (
        <div className="busca-caixa painel"><Command.List className="busca-lista vagas">
          {q && s.total > 0 && item('texto', <Search aria-hidden />, `Tudo com “${s.corrigida || q}” e parecidos`, s.total, () => chip('texto', s.corrigida || q))}
          {s.cargos.length > 0 && <Command.Group heading={q ? 'Cargos' : 'Cargos com mais vagas'}>{s.cargos.map((o) => item(`c${o.valor}`, <BriefcaseBusiness aria-hidden />, o.valor, o.n, () => chip('cargo', o.valor)))}</Command.Group>}
          {s.cidades.length > 0 && <Command.Group heading="Cidades">{s.cidades.map((o) => item(`l${o.valor}`, <MapPin aria-hidden />, o.valor, o.n, () => { filtrar({ cidade: o.valor, texto: '' }); fim() }))}</Command.Group>}
          {s.parecidos.length > 0 && <Command.Group heading="Trabalhos parecidos">{s.parecidos.map((o) => item(`p${o.valor}`, <Sparkles aria-hidden />, o.valor, o.n, () => chip('cargo', o.valor)))}</Command.Group>}
          {s.areas.length > 0 && <Command.Group heading="Áreas">{s.areas.map((o) => item(`a${o.valor}`, <Layers aria-hidden />, o.valor, o.n, () => { filtrar({ area: o.valor, texto: '' }); fim() }))}</Command.Group>}
          {s.empresas.length > 0 && <Command.Group heading="Empresas">{s.empresas.map((o) => item(`e${o.valor}`, <Building2 aria-hidden />, o.valor, o.n, () => chip('empresa', o.valor)))}</Command.Group>}
          {q && !s.total && !s.cidades.length && !s.empresas.length && <p className="busca-aviso"><b>Nenhuma vaga com “{q}”.</b><br />Tente outra palavra ou tire algum filtro.</p>}
        </Command.List></div>
      )}
    </Command>
  )
}

function Barras({ itens, valor, mudar, limite = 8 }: { itens: [string, number][]; valor: string | null; mudar: (v: string | null) => void; limite?: number }) {
  const [tudo, setTudo] = useState(false)
  const maior = Math.max(1, ...itens.map((i) => i[1]))
  const mostra = tudo ? itens : itens.filter(([n], i) => i < limite || n === valor)
  return (
    <>
      <div className="barras">{mostra.map(([nome, n]) => (
        <button key={nome} aria-pressed={valor === nome} data-apagada={!!valor && valor !== nome} onClick={() => mudar(valor === nome ? null : nome)}>
          <span className="barra-nome">{nome}</span><span className="barra-valor">{num(n)}</span><span className="barra-trilho"><i style={{ width: `${(n / maior) * 100}%` }} /></span>
        </button>
      ))}</div>
      {itens.length > limite && <button className="ligacao" onClick={() => setTudo(!tudo)}>{tudo ? 'Mostrar menos' : `Ver todas (${itens.length})`}</button>}
    </>
  )
}

export function FiltroVagas() {
  const { f, filtrar, tirar } = useVagas()
  const { visiveis, diretas, cidades, areas, contratos, dados, erro, repetir } = useVisiveis()
  if (erro) return <div className="resumo"><p className="erro" role="alert"><CircleAlert aria-hidden />Não deu para carregar as vagas.</p><button className="botao" onClick={() => repetir()}>Tentar de novo</button></div>
  if (!dados) return <div className="esqueletos" role="status" aria-label="Carregando vagas">{[70, 42, 180, 180].map((h, i) => <i key={i} style={{ height: h }} />)}</div>
  const mudou = JSON.stringify(f) !== JSON.stringify(SEM_FILTRO), parecidas = visiveis.length - diretas
  const buscando = !!f.texto.trim() || f.chips.some((c) => c.tipo === 'texto')
  return (
    <div className="resumo">
      <h1>{f.cidade ? `Vagas em ${f.cidade}` : 'Vagas no Rio Grande do Sul'}</h1>
      <div className="destaque"><strong>{num(visiveis.length)}</strong><span>{visiveis.length === 1 ? 'vaga' : 'vagas'}<br />{mudou ? 'com esses filtros' : 'abertas'}</span></div>
      <p className="comparacao">{buscando && f.parecidas && parecidas > 0 ? <><b>{num(diretas)}</b> com o termo no cargo e <b>{num(parecidas)}</b> parecidas.</> : <>Atualizadas em {new Date(dados.atualizado).toLocaleDateString('pt-BR')}.</>}</p>
      {mudou && (
        <div className="fichas ativas">
          {f.chips.map((c) => <button key={c.tipo + c.valor} className="ficha" onClick={() => tirar(c)} aria-label={`Tirar ${c.valor}`}>{c.valor} <X /></button>)}
          {f.cidade && <button className="ficha" onClick={() => filtrar({ cidade: null })} aria-label={`Tirar ${f.cidade}`}>{f.cidade} <X /></button>}
          {f.lugar && <button className="ficha" onClick={() => filtrar({ lugar: null })} aria-label="Tirar o ponto do mapa">Um ponto do mapa <X /></button>}
          {f.area && <button className="ficha" onClick={() => filtrar({ area: null })} aria-label={`Tirar ${f.area}`}>{f.area} <X /></button>}
          {f.contrato && <button className="ficha" onClick={() => filtrar({ contrato: null })} aria-label={`Tirar ${f.contrato}`}>{f.contrato} <X /></button>}
          <button className="ligacao" onClick={() => filtrar(SEM_FILTRO)}>Limpar tudo</button>
        </div>
      )}
      {buscando && <section><h2>Alcance da busca</h2><Segmentos rotulo="Alcance da busca" valor={f.parecidas} mudar={(parecidas) => filtrar({ parecidas })} opcoes={[[true, 'Incluir parecidas'], [false, 'Só no cargo']]} /></section>}
      <section><h2>Cidade</h2><Barras itens={cidades} valor={f.cidade} mudar={(cidade) => filtrar({ cidade })} limite={6} /></section>
      <section><h2>Área</h2><Barras itens={areas} valor={f.area} mudar={(area) => filtrar({ area })} /></section>
      <section>
        <h2>Publicada</h2>
        <Segmentos rotulo="Publicada" valor={f.dias} mudar={(dias) => filtrar({ dias })} opcoes={[[0, 'Qualquer data'], [7, '7 dias'], [30, '30 dias']]} />
        <h2 className="outro">Como é o trabalho</h2>
        <Segmentos rotulo="Como é o trabalho" valor={f.modo} mudar={(modo) => filtrar({ modo })} opcoes={[['', 'Tanto faz'], ['Presencial', 'Presencial'], ['Híbrido', 'Híbrido']]} />
        <label className="caixa primeira"><input type="checkbox" checked={f.exato} onChange={(e) => filtrar({ exato: e.target.checked })} /> Só com endereço ou unidade no mapa</label>
        <label className="caixa"><input type="checkbox" checked={f.semAgencia} onChange={(e) => filtrar({ semAgencia: e.target.checked })} /> Esconder agências e confidenciais</label>
        <label className="caixa"><input type="checkbox" checked={f.comBanco} onChange={(e) => filtrar({ comBanco: e.target.checked })} /> Incluir banco de talentos</label>
      </section>
      <section><h2>Contrato</h2><Barras itens={contratos} valor={f.contrato} mudar={(contrato) => filtrar({ contrato })} /></section>
      <p className="nota fonte">Vagas públicas da {Object.entries(dados.fontes).map(([n, t]) => `${n} (${num(t)})`).join(' e da ')}. A candidatura é feita no site original.</p>
    </div>
  )
}

export function ListaVagas() {
  const { f, filtrar, abrir, salvas } = useVagas()
  const { visiveis, dados } = useVisiveis()
  const [aba, setAba] = useState<'achadas' | 'salvas'>('achadas')
  const guardadas = useMemo(() => Object.values(salvas), [salvas])
  const itens = aba === 'achadas' ? visiveis : guardadas
  const rolagem = useRef<HTMLDivElement>(null)
  const v = useVirtualizer({ count: itens.length, getScrollElement: () => rolagem.current, estimateSize: () => 76, overscan: 8 })
  useEffect(() => { rolagem.current?.scrollTo({ top: 0 }) }, [f, aba])
  return (
    <div className="lista-tela">
      <header className="lista-topo"><Segmentos rotulo="Qual lista" valor={aba} mudar={setAba} opcoes={[['achadas', dados ? `Vagas (${num(visiveis.length)})` : 'Vagas'], ['salvas', `Salvas (${guardadas.length})`]]} /></header>
      {f.lugar && aba === 'achadas' && <div className="neste-ponto"><MapPin aria-hidden /><span>Só as vagas do ponto escolhido</span><button className="ligacao" onClick={() => filtrar({ lugar: null })}>Ver todas</button></div>}
      {itens.length ? (
        <div className="rolavel" ref={rolagem}><ul className="medicos" style={{ height: v.getTotalSize() }}>
          {v.getVirtualItems().map((l) => {
            const x = itens[l.index]!
            return (
              <li key={x.id} style={{ transform: `translateY(${l.start}px)`, height: l.size }}>
                <button className="empresa vaga" onClick={() => { abrir(x.id); useEstado.getState().voar(x.lon, x.lat, x.nivel === 'cidade' ? 12.5 : x.nivel === 'bairro' ? 14 : 16.2) }}>
                  <i className={`ponto ${classeVaga(x.nivel)}`} aria-hidden />
                  <span><b>{x.titulo}</b><small>{x.empresa}</small><small>{[x.bairro, x.cidade].filter(Boolean).join(', ')} · {quando(x.data)}</small></span>
                  {salvas[x.id] && <Bookmark className="salva" aria-label="Salva" />}
                </button>
              </li>
            )
          })}
        </ul></div>
      ) : aba === 'salvas' ? <Vazio titulo="Nenhuma vaga salva" texto="Abra uma vaga e toque em Salvar para guardar aqui." />
        : dados ? <Vazio titulo="Nenhuma vaga assim" texto="Tente outra palavra ou tire algum filtro."><button className="botao" onClick={() => filtrar(SEM_FILTRO)}>Limpar tudo</button></Vazio>
        : <div className="esqueletos" role="status" aria-label="Carregando vagas">{Array.from({ length: 8 }, (_, i) => <i key={i} style={{ height: 58, opacity: 1 - i * 0.1 }} />)}</div>}
    </div>
  )
}

const LOCAL: Record<Nivel, [string, string]> = {
  endereco: ['Endereço do anúncio', 'Endereço informado na vaga.'],
  rua: ['Rua do anúncio', 'A rua foi informada na vaga, mas a posição nela é aproximada.'],
  empresa: ['Unidade encontrada no mapa', 'A vaga não traz o endereço. Esta é a unidade da empresa, ou o shopping citado, que achamos na cidade: confirme antes de ir.'],
  bairro: ['Só o bairro', 'A vaga não traz o endereço. O ponto fica no meio do bairro.'],
  cidade: ['Só a cidade', 'A vaga não traz o endereço. O ponto fica no centro da cidade, não no local de trabalho.'],
}
const reais = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })

export function FichaVaga({ v }: { v: Vaga }) {
  const { abrir, salvar, salvas, por } = useVagas()
  const voar = useEstado((e) => e.voar)
  const perdida = !!v.rua && (v.nivel === 'cidade' || v.nivel === 'bairro')
  const [titulo, explica] = perdida ? ['Endereço fora do mapa', `A vaga informa o endereço, mas ele não foi encontrado no mapa. O ponto fica no meio ${v.nivel === 'cidade' ? 'da cidade' : 'do bairro'}: use o Google Maps.`] as const : LOCAL[v.nivel], salva = !!salvas[v.id]
  const mapa = `https://www.google.com/maps/search/?${new URLSearchParams({ api: '1', query: [v.nivel === 'empresa' || (!v.rua && !v.agencia) ? v.empresa : '', v.rua, v.bairro, v.cidade, 'RS'].filter(Boolean).join(', ') })}`
  const url = /^https:\/\//.test(v.url) ? v.url : undefined
  return (
    <div className="detalhes">
      <nav><button className="icone rotulado" onClick={() => abrir(null)}><ArrowLeft /> Lista</button>
        <button className="icone" aria-label="Mostrar no mapa" onClick={() => voar(v.lon, v.lat, v.nivel === 'cidade' ? 12.5 : 16.5)}><LocateFixed /></button></nav>
      <div className="rolavel ficha-corpo">
        <header className="cabecalho"><h2>{v.titulo}</h2><p>{v.empresa}</p>
          <div className="etiquetas"><span>{v.contrato}</span><span>{v.modo}</span>{v.salario && <span>{v.salario.map(reais).join(' a ')}</span>}<span>Publicada {quando(v.data)}</span></div></header>
        <div className="contatos">
          <a className="botao principal" href={url} target="_blank" rel="noopener noreferrer">Ver vaga completa na {v.fonte} <ExternalLink aria-hidden /></a>
          <button className="botao" aria-pressed={salva} onClick={() => salvar(v)}><Bookmark aria-hidden className={salva ? 'cheia' : ''} /> {salva ? 'Salva neste navegador' : 'Salvar vaga'}</button>
        </div>
        <section><h3>Local</h3>
          <div className="local"><i className={`ponto ${classeVaga(v.nivel)}`} aria-hidden /><div><b>{titulo}</b><p>{[v.rua, v.bairro, v.cidade].filter(Boolean).join(' · ')}</p><p className="nota">{explica}</p></div></div>
          {v.agencia && <p className="erro"><CircleAlert aria-hidden />Anúncio de agência ou de empresa confidencial. O endereço da agência não é usado aqui: o local vem só do que a vaga descreve.</p>}
          <a className="botao" href={mapa} target="_blank" rel="noopener noreferrer"><MapaIcone aria-hidden /> Ver no Google Maps</a>
        </section>
        {v.trecho && <section><h3>Sobre a vaga</h3><p className="trecho">{v.trecho}</p></section>}
        <section><h3>Ver mais</h3><div className="fichas">
          <button className="ficha solta" onClick={() => por({ tipo: 'cargo', valor: v.cargo })}>{v.cargo}</button>
          {norm(v.empresa).includes('confidencial') ? null : <button className="ficha solta" onClick={() => por({ tipo: 'empresa', valor: v.empresa })}>{v.empresa}</button>}
        </div></section>
      </div>
    </div>
  )
}
