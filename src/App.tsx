import { useEffect, useState, useSyncExternalStore } from 'react'
import { Busca } from './Busca'
import { useEstado } from './estado'
import { Folha } from './Folha'
import { Mapa } from './Mapa'
import { Aviso, Controles, Ficha, Filtro, Legenda, Lista } from './Paineis'
import { useResultado } from './resultado'

const consulta = matchMedia('(max-width: 859px)')
const useCelular = () => useSyncExternalStore((f) => (consulta.addEventListener('change', f), () => consulta.removeEventListener('change', f)), () => consulta.matches)

export function App() {
  const celular = useCelular()
  const { aberta, fase } = useEstado()
  const empresa = useResultado().porId.get(aberta ?? '')
  const [aba, setAba] = useState<'busca' | 'lista'>('busca')
  useEffect(() => { if (fase === 'pronto') setAba('lista') }, [fase])
  const ficha = empresa && <Ficha key={empresa.id} e={empresa} />
  return (
    <main>
      <Mapa />
      {celular ? (
        <>
          <div className="topo-celular"><Busca /></div>
          <Controles vertical />
          <Folha chave={ficha ? 'detalhe' : 'inicio'} topo={<Legenda compacta />}>
            {ficha || <>
              <div className="abas" role="tablist">
                <button role="tab" aria-selected={aba === 'busca'} onClick={() => setAba('busca')}>Busca e filtros</button>
                <button role="tab" aria-selected={aba === 'lista'} onClick={() => setAba('lista')}>Empresas</button>
              </div>
              {aba === 'busca' ? <div className="rolavel"><Filtro /></div> : <Lista />}
            </>}
          </Folha>
        </>
      ) : (
        <>
          <div className="coluna-esquerda"><Busca /><section className="painel rolavel" aria-label="Busca e filtros"><Filtro /></section></div>
          <aside className="painel painel-direito" aria-label={empresa ? 'Empresa' : 'Empresas'}>
            {ficha}
            <div className="lista-guardada" hidden={!!ficha}><Lista /></div>
          </aside>
          <div className="rodape-mapa com-direita"><Legenda /><Controles /></div>
        </>
      )}
      <Aviso />
    </main>
  )
}
