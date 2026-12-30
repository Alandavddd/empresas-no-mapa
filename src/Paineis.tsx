import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { ArrowLeft, AtSign, Box, CircleAlert, Download, ExternalLink, Globe, LocateFixed, Map as MapaIcone, Maximize, MessageCircle, Minus, Moon, Phone, Plus, Search, SearchX, Sun, X } from 'lucide-react'
import { SITUACOES, celular, endereco, planilha, temInstagram, temSite, type Empresa, type Escolha, type Situacao } from './empresas'
import { FILTROS, useEstado } from './estado'
import { enquadrar, mapaAtual } from './Mapa'
import { classe, useResultado } from './resultado'

const num = (n: number) => n.toLocaleString('pt-BR')

function Segmentos<T extends string | number | boolean | undefined>({ rotulo, valor, opcoes, mudar }: { rotulo: string; valor: T; opcoes: [T, string][]; mudar: (v: T) => void }) {
  return (
    <div className="segmentos largo" role="radiogroup" aria-label={rotulo}>
      {opcoes.map(([v, nome]) => <button key={nome} role="radio" aria-checked={v === valor} onClick={() => mudar(v)}>{nome}</button>)}
    </div>
  )
}
const Vazio = ({ titulo, texto, children }: { titulo: string; texto: string; children?: ReactNode }) => (
  <div className="vazio"><SearchX aria-hidden /><strong>{titulo}</strong><p>{texto}</p>{children}</div>
)

export function Filtro() {
  const { raio, definir, buscar, fase, filtros, filtrar, busca, empresas, centro } = useEstado()
  const { visiveis, ramos } = useResultado()
  const mudou = !busca || busca.raio !== raio || busca.lat !== centro.lat || busca.lon !== centro.lon
  const maior = Math.max(1, ...ramos.map((r) => r[1]))
  return (
    <div className="resumo">
      <h1>{busca ? (busca.cidade ? `${busca.cidade}, RS` : 'Área escolhida') : 'Escolha uma área'}</h1>
      {busca ? (
        <>
          <div className="destaque"><strong>{num(visiveis.length)}</strong><span>{visiveis.length === 1 ? 'empresa' : 'empresas'}<br />com esses filtros</span></div>
          <p className="comparacao">De <b>{num(empresas.length)}</b> cadastradas nesta área.{busca.cortada && ' A área tem mais do que cabe: use um raio menor.'}</p>
        </>
      ) : <p className="comparacao">Procure uma cidade acima ou clique no mapa.</p>}
      <section>
        <h2>Raio</h2>
        <Segmentos rotulo="Raio da busca" valor={raio} mudar={(v) => definir({ raio: v })} opcoes={[[500, '500 m'], [1000, '1 km'], [2000, '2 km'], [5000, '5 km']]} />
        <button className={`botao buscar ${mudou || fase === 'erro' ? 'principal' : ''}`} onClick={() => buscar()} disabled={fase === 'buscando'}>
          {fase === 'buscando' ? <><span className="girando" /> Buscando empresas…</> : <><Search /> {mudou ? 'Buscar empresas aqui' : 'Buscar de novo'}</>}
        </button>
        {fase === 'erro' && <p className="erro" role="alert"><CircleAlert aria-hidden />O servidor gratuito não respondeu. Espere um minuto e tente de novo, ou use um raio menor.</p>}
      </section>
      <section>
        <h2>Presença na internet</h2>
        <div className="linha-filtro"><span>Site</span><Segmentos<Escolha> rotulo="Site" valor={filtros.site} mudar={(site) => filtrar({ site })} opcoes={[['sem', 'Sem'], ['com', 'Com'], ['tanto', 'Tanto faz']]} /></div>
        <div className="linha-filtro"><span>Instagram</span><Segmentos<Escolha> rotulo="Instagram" valor={filtros.instagram} mudar={(instagram) => filtrar({ instagram })} opcoes={[['sem', 'Sem'], ['com', 'Com'], ['tanto', 'Tanto faz']]} /></div>
        <label className="caixa"><input type="checkbox" checked={filtros.telefone} onChange={(e) => filtrar({ telefone: e.target.checked })} /> Só com telefone</label>
        <label className="caixa"><input type="checkbox" checked={filtros.semRedes} onChange={(e) => filtrar({ semRedes: e.target.checked })} /> Esconder grandes redes e franquias</label>
      </section>
      {ramos.length > 0 && (
        <section>
          <h2>Ramo</h2>
          <div className="barras">{ramos.map(([ramo, n]) => (
            <button key={ramo} aria-pressed={filtros.ramo === ramo} data-apagada={!!filtros.ramo && filtros.ramo !== ramo} onClick={() => filtrar({ ramo: filtros.ramo === ramo ? null : ramo })}>
              <span className="barra-nome">{ramo}</span><span className="barra-valor">{num(n)}</span>
              <span className="barra-trilho"><i style={{ width: `${(n / maior) * 100}%` }} /></span>
            </button>
          ))}</div>
        </section>
      )}
      <p className="nota fonte">Dados abertos do OpenStreetMap. <b>“Sem” quer dizer que não há nada cadastrado:</b> confira antes de chamar a empresa.</p>
    </div>
  )
}

export function Lista() {
  const { fase, busca, marcas, definir, filtrar } = useEstado()
  const { visiveis, salvas } = useResultado()
  const [aba, setAba] = useState<'achadas' | 'salvas'>('achadas')
  const [texto, setTexto] = useState('')
  const base = aba === 'achadas' ? visiveis : salvas
  const q = texto.trim().toLowerCase()
  const itens = q ? base.filter((e) => `${e.nome} ${e.tipo} ${e.endereco}`.toLowerCase().includes(q)) : base
  const rolagem = useRef<HTMLDivElement>(null)
  const v = useVirtualizer({ count: itens.length, getScrollElement: () => rolagem.current, estimateSize: () => 62, overscan: 8 })
  const baixar = () => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([planilha(itens, marcas)], { type: 'text/csv;charset=utf-8' }))
    a.download = aba === 'salvas' ? 'minha-lista.csv' : 'empresas.csv'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  return (
    <div className="lista-tela">
      <header className="lista-topo">
        <Segmentos rotulo="Qual lista" valor={aba} mudar={setAba} opcoes={[['achadas', 'Encontradas'], ['salvas', `Minha lista (${salvas.length})`]]} />
        <button className="icone" onClick={baixar} disabled={!itens.length} aria-label="Baixar planilha" title="Baixar planilha"><Download /></button>
      </header>
      {base.length > 0 && (
        <label className="filtro-lista"><Search aria-hidden /><input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Filtrar por nome, tipo ou rua" aria-label="Filtrar por nome, tipo ou rua" /><span>{num(itens.length)}</span></label>
      )}
      {aba === 'achadas' && fase === 'buscando' ? (
        <div className="esqueletos" role="status" aria-label="Buscando">{Array.from({ length: 8 }, (_, i) => <i key={i} style={{ height: 46, opacity: 1 - i * 0.1 }} />)}</div>
      ) : itens.length ? (
        <div className="rolavel" ref={rolagem}>
          <ul className="medicos" style={{ height: v.getTotalSize() }}>
            {v.getVirtualItems().map((l) => {
              const e = itens[l.index]!, m = marcas[e.id]
              return (
                <li key={e.id} style={{ transform: `translateY(${l.start}px)`, height: l.size }}>
                  <button className="empresa" onClick={() => { definir({ aberta: e.id }); useEstado.getState().voar(e.lon, e.lat, 16.5) }}>
                    <i className={`ponto ${classe(e, m)}`} aria-hidden />
                    <span><b>{e.nome}</b><small>{[e.tipo, e.telefones[0] ?? 'sem telefone'].join(' · ')}</small></span>
                    {m?.situacao && <em>{SITUACOES[m.situacao]}</em>}
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      ) : q ? <Vazio titulo="Nada com esse texto" texto="Tente outra palavra." />
        : aba === 'salvas' ? <Vazio titulo="Sua lista está vazia" texto="Abra uma empresa e marque Interesse ou Contatada para guardar aqui." />
        : busca ? <Vazio titulo="Nenhuma empresa assim aqui" texto="Aumente o raio ou afrouxe os filtros."><button className="botao" onClick={() => filtrar({ ...FILTROS, site: 'tanto', instagram: 'tanto', semRedes: false })}>Mostrar todas</button></Vazio>
        : <Vazio titulo="Nenhuma busca ainda" texto="Escolha um ponto no mapa e clique em Buscar empresas aqui." />}
    </div>
  )
}

function Conferir({ rotulo, icone, achado, tem, marcado, mudar, procurar }: { rotulo: string; icone: ReactNode; achado: string; tem: boolean; marcado?: boolean; mudar: (v: boolean | undefined) => void; procurar: string }) {
  return (
    <div className="conferir">
      <div className="conferir-topo">{icone}<b>{rotulo}</b>
        <span className={tem ? '' : 'livre'}>{marcado !== undefined ? (tem ? 'Tem, conferido' : 'Não tem, conferido') : tem ? 'Cadastrado' : 'Falta conferir'}</span></div>
      <a className="botao" href={achado || procurar} target="_blank" rel="noopener noreferrer">{achado ? 'Abrir' : 'Procurar no Google'} <ExternalLink aria-hidden /></a>
      <Segmentos<boolean | undefined> rotulo={`${rotulo}: o que você conferiu`} valor={marcado} mudar={(v) => mudar(v === marcado ? undefined : v)} opcoes={[[false, 'Não tem'], [true, 'Tem']]} />
    </div>
  )
}

export function Ficha({ e }: { e: Empresa }) {
  const { marcas, marcar, definir, voar } = useEstado()
  const m = marcas[e.id]
  const google = (q: string) => `https://www.google.com/search?${new URLSearchParams({ q })}`
  const local = [e.nome, e.cidade || 'RS'].join(' ')
  const zap = celular(e)
  const facebook = e.facebook && endereco(e.facebook)
  return (
    <div className="detalhes">
      <nav><button className="icone rotulado" onClick={() => definir({ aberta: null })}><ArrowLeft /> Lista</button>
        <button className="icone" aria-label="Mostrar no mapa" onClick={() => voar(e.lon, e.lat, 17)}><LocateFixed /></button></nav>
      <div className="rolavel ficha-corpo">
        <header className="cabecalho"><h2>{e.nome}</h2><p>{e.tipo}</p><p className="nota">{[e.endereco, e.cidade].filter(Boolean).join(' · ') || 'Endereço não cadastrado'}</p></header>
        <div className="contatos">
          {e.telefones.length ? e.telefones.map((t) => <a key={t} className="botao" href={`tel:${t.replace(/[^\d+]/g, '')}`}><Phone aria-hidden /> {t}</a>) : <p className="nota">Sem telefone cadastrado. Veja no Google Maps.</p>}
          {zap && <a className="botao principal" href={`https://wa.me/55${zap.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer"><MessageCircle aria-hidden /> Abrir no WhatsApp</a>}
          <a className="botao" href={`https://www.google.com/maps/search/?${new URLSearchParams({ api: '1', query: [e.nome, e.endereco, e.cidade, 'RS'].filter(Boolean).join(', ') })}`} target="_blank" rel="noopener noreferrer"><MapaIcone aria-hidden /> Ver no Google Maps</a>
          {facebook && <a className="botao" href={facebook} target="_blank" rel="noopener noreferrer">Facebook <ExternalLink aria-hidden /></a>}
          {e.email && <a className="botao" href={`mailto:${encodeURIComponent(e.email)}`}>{e.email}</a>}
        </div>
        <section><h3>Conferir</h3>
          <Conferir rotulo="Site" icone={<Globe aria-hidden />} achado={e.site} tem={temSite(e, m)} marcado={m?.site} mudar={(site) => marcar(e, { site })} procurar={google(local)} />
          <Conferir rotulo="Instagram" icone={<AtSign aria-hidden />} achado={e.instagram} tem={temInstagram(e, m)} marcado={m?.instagram} mudar={(instagram) => marcar(e, { instagram })} procurar={google(`site:instagram.com ${local}`)} />
        </section>
        <section><h3>Situação</h3>
          <Segmentos<Situacao | undefined> rotulo="Situação" valor={m?.situacao} mudar={(s) => marcar(e, { situacao: s === m?.situacao ? undefined : s })} opcoes={Object.entries(SITUACOES) as [Situacao, string][]} />
          <textarea value={m?.nota ?? ''} onChange={(x) => marcar(e, { nota: x.target.value })} placeholder="Anotação: com quem falou, preço, quando voltar" aria-label="Anotação" rows={3} />
          <p className="nota">Fica salvo só neste navegador.</p>
        </section>
      </div>
    </div>
  )
}

export function Controles({ vertical = false }: { vertical?: boolean }) {
  const { relevo, tema, definir, trocarTema } = useEstado()
  return (
    <div className={`controles painel ${vertical ? 'vertical' : ''}`} role="toolbar" aria-label="Controles do mapa">
      <button className="icone rotulado" aria-pressed={relevo} onClick={() => definir({ relevo: !relevo })} title="Relevo 3D"><Box /> <span>Relevo 3D</span></button>
      {!vertical && <>
        <button className="icone" onClick={() => mapaAtual()?.zoomIn()} aria-label="Aproximar"><Plus /></button>
        <button className="icone" onClick={() => mapaAtual()?.zoomOut()} aria-label="Afastar"><Minus /></button>
      </>}
      <button className="icone" onClick={enquadrar} aria-label="Ver a área inteira" title="Ver a área inteira"><Maximize /></button>
      <button className="icone" onClick={trocarTema} aria-label={tema === 'escuro' ? 'Usar tema claro' : 'Usar tema escuro'}>{tema === 'escuro' ? <Sun /> : <Moon />}</button>
    </div>
  )
}
export function Legenda({ compacta = false }: { compacta?: boolean }) {
  const relevo = useEstado((e) => e.relevo)
  return (
    <div className={`legenda chaves ${compacta ? 'compacta' : 'painel'}`}>
      {relevo ? <span>Coluna mais alta: mais empresas</span> : <>
        <span><i className="ponto alvo" />Sem os dois</span><span><i className="ponto parcial" />Só um deles</span><span><i className="ponto completa" />Site e Instagram</span></>}
    </div>
  )
}
export function Aviso() {
  const { aviso, definir } = useEstado()
  useEffect(() => { if (!aviso) return; const t = setTimeout(() => definir({ aviso: '' }), 5000); return () => clearTimeout(t) }, [aviso, definir])
  return aviso ? <div className="aviso-flutuante painel" role="status">{aviso}<button className="icone" aria-label="Fechar aviso" onClick={() => definir({ aviso: '' })}><X /></button></div> : null
}
