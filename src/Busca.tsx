import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Command } from 'cmdk'
import { MapPin, Search, X } from 'lucide-react'
import { useEstado } from './estado'
import { buscarLugares, type Lugar } from './rede'

export function Busca() {
  const [texto, setTexto] = useState('')
  const [termo, setTermo] = useState('')
  const [aberta, setAberta] = useState(false)
  const caixa = useRef<HTMLDivElement>(null)
  const campo = useRef<HTMLInputElement>(null)
  useEffect(() => { const t = setTimeout(() => setTermo(texto.trim()), 300); return () => clearTimeout(t) }, [texto])
  const { data, isError } = useQuery({ queryKey: ['lugares', termo], queryFn: ({ signal }) => buscarLugares(termo, signal), enabled: termo.length >= 3 })
  useEffect(() => {
    const fora = (e: PointerEvent) => { if (!caixa.current?.contains(e.target as Node)) setAberta(false) }
    const atalho = (e: KeyboardEvent) => {
      if (e.key === '/' && !/INPUT|TEXTAREA/.test((e.target as HTMLElement).tagName)) { e.preventDefault(); campo.current?.focus() }
    }
    addEventListener('pointerdown', fora); addEventListener('keydown', atalho)
    return () => { removeEventListener('pointerdown', fora); removeEventListener('keydown', atalho) }
  }, [])
  const escolher = (l: Lugar) => {
    const { mover, voar } = useEstado.getState()
    mover(l.lat, l.lon); voar(l.lon, l.lat, 14)
    setAberta(false); setTexto(''); campo.current?.blur()
  }
  return (
    <Command ref={caixa} className="busca painel" shouldFilter={false} loop onKeyDown={(e) => { if (e.key === 'Escape') { setAberta(false); campo.current?.blur() } }}>
      <div className="busca-campo">
        <Search aria-hidden />
        <Command.Input ref={campo} value={texto} onValueChange={(v) => { setTexto(v); setAberta(true) }} onFocus={() => setAberta(true)}
          placeholder="Cidade, bairro ou rua no RS" aria-label="Buscar cidade, bairro ou rua no Rio Grande do Sul" />
        {texto ? <button className="icone" onClick={() => { setTexto(''); campo.current?.focus() }} aria-label="Limpar busca"><X /></button> : <kbd>/</kbd>}
      </div>
      {aberta && texto.trim().length >= 3 && (
        <div className="busca-caixa painel"><Command.List className="busca-lista">
          {isError ? <p className="busca-aviso">A busca falhou. Tente de novo ou clique direto no mapa.</p>
            : !data || termo !== texto.trim() ? <p className="busca-aviso">Buscando…</p>
            : !data.length ? <p className="busca-aviso"><b>Nada encontrado no Rio Grande do Sul.</b><br />Confira a grafia ou clique direto no mapa.</p>
            : <Command.Group heading="Lugares">{data.map((l) => (
                <Command.Item key={l.id} value={l.id} onSelect={() => escolher(l)}><MapPin aria-hidden /><span><b>{l.nome}</b><small>{l.detalhe}</small></span></Command.Item>
              ))}</Command.Group>}
        </Command.List></div>
      )}
    </Command>
  )
}
