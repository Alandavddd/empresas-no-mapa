import type { ReactNode } from 'react'
import { SearchX } from 'lucide-react'

export const num = (n: number) => n.toLocaleString('pt-BR')
export function Segmentos<T extends string | number | boolean | undefined>({ rotulo, valor, opcoes, mudar }: { rotulo: string; valor: T; opcoes: [T, string][]; mudar: (v: T) => void }) {
  return (
    <div className="segmentos largo" role="radiogroup" aria-label={rotulo}>
      {opcoes.map(([v, nome]) => <button key={nome} role="radio" aria-checked={v === valor} onClick={() => mudar(v)}>{nome}</button>)}
    </div>
  )
}
export const Vazio = ({ titulo, texto, children }: { titulo: string; texto: string; children?: ReactNode }) => (
  <div className="vazio"><SearchX aria-hidden /><strong>{titulo}</strong><p>{texto}</p>{children}</div>
)
