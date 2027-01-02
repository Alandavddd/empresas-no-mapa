import { useEffect, useState, useSyncExternalStore } from 'react'
import { Busca } from './Busca'
import { useEstado } from './estado'
import { Folha } from './Folha'
import { Mapa } from './Mapa'
import { Aviso, Controles, Ficha, Filtro, Legenda, Lista, TrocaModo } from './Paineis'
import { BuscaVagas, FichaVaga, FiltroVagas, ListaVagas } from './PaineisVagas'
import { useVagas, useVisiveis } from './estadoVagas'
import { useResultado } from './resultado'

const consulta = matchMedia('(max-width: 859px)')
const useCelular = () => useSyncExternalStore((f) => (consulta.addEventListener('change', f), () => consulta.removeEventListener('change', f)), () => consulta.matches)

export function App() {
  const celular = useCelular()
  const { aberta, fase, modo } = useEstado()
  const vagas = modo === 'vagas'
  const { visiveis } = useVisiveis()
  const { aberta: idVaga, salvas, f: { lugar } } = useVagas()
  const vaga = vagas && idVaga ? visiveis.find((v) => v.id === idVaga) ?? salvas[idVaga] : undefined
  const empresa = useResultado().porId.get(aberta ?? '')
  const [aba, setAba] = useState<'busca' | 'lista'>('busca')
  useEffect(() => { if (fase === 'pronto') setAba('lista') }, [fase])
  useEffect(() => { if (lugar) setAba('lista') }, [lugar])
  const ficha = vagas ? vaga && <FichaVaga key={vaga.id} v={vaga} /> : empresa && <Ficha key={empresa.id} e={empresa} />
  const filtro = vagas ? <FiltroVagas /> : <Filtro />, lista = vagas ? <ListaVagas /> : <Lista />, campo = vagas ? <BuscaVagas /> : <Busca />
  return (
    <main>
      <Mapa />
      {celular ? (
        <>
          <div className="topo-celular"><TrocaModo />{campo}</div>
          <Controles vertical />
          <Folha chave={ficha ? 'detalhe' : 'inicio'} topo={<Legenda compacta />}>
            {ficha || <>
              <div className="abas" role="tablist">
                <button role="tab" aria-selected={aba === 'busca'} onClick={() => setAba('busca')}>Busca e filtros</button>
                <button role="tab" aria-selected={aba === 'lista'} onClick={() => setAba('lista')}>{vagas ? 'Vagas' : 'Empresas'}</button>
              </div>
              {aba === 'busca' ? <div className="rolavel">{filtro}</div> : lista}
            </>}
          </Folha>
        </>
      ) : (
        <>
          <div className="coluna-esquerda"><TrocaModo />{campo}<section className="painel rolavel" aria-label="Busca e filtros">{filtro}</section></div>
          <aside className="painel painel-direito" aria-label={vagas ? 'Vagas' : 'Empresas'}>
            {ficha}
            <div className="lista-guardada" hidden={!!ficha}>{lista}</div>
          </aside>
          <div className="rodape-mapa com-direita"><Legenda /><Controles /></div>
        </>
      )}
      <Aviso />
    </main>
  )
}
