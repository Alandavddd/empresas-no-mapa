import { useEffect, useRef, useState, type ReactNode } from 'react'
import { animate, motion, useMotionValue, type PanInfo } from 'motion/react'

type Parada = 'baixa' | 'meia' | 'cheia'
const altura = (p: Parada) => (p === 'baixa' ? 172 : p === 'meia' ? Math.round(innerHeight * 0.5) : innerHeight - 128)
const ORDEM: Parada[] = ['baixa', 'meia', 'cheia']

/** Painel que sobe de baixo no celular. A alça arrasta ou, com um toque, alterna. */
export function Folha({ children, topo, chave }: { children: ReactNode; topo: ReactNode; chave: string }) {
  const [parada, setParada] = useState<Parada>('meia')
  const h = useMotionValue(altura('meia'))
  const inicio = useRef(0)
  const arrastou = useRef(false)

  const ir = (p: Parada) => {
    setParada(p)
    animate(h, altura(p), { type: 'spring', stiffness: 380, damping: 38 })
  }
  useEffect(() => { if (chave === 'detalhe' && parada === 'baixa') ir('meia') }, [chave]) // eslint-disable-line
  useEffect(() => {
    const ajustar = () => h.set(altura(parada))
    addEventListener('resize', ajustar)
    return () => removeEventListener('resize', ajustar)
  }, [parada, h])

  const soltar = (_: unknown, info: PanInfo) => {
    const alvo = h.get() - info.velocity.y * 0.18
    ir(ORDEM.reduce((a, b) => (Math.abs(altura(b) - alvo) < Math.abs(altura(a) - alvo) ? b : a)))
    setTimeout(() => { arrastou.current = false })
  }
  return (
    <motion.section className="folha" style={{ height: h }} aria-label="Painel">
      <motion.div
        className="folha-topo"
        onPanStart={() => { inicio.current = h.get(); arrastou.current = true }}
        onPan={(_, i) => h.set(Math.min(altura('cheia'), Math.max(120, inicio.current - i.offset.y)))}
        onPanEnd={soltar}
      >
        <button
          className="alca" aria-label={parada === 'cheia' ? 'Baixar painel' : 'Subir painel'}
          onClick={() => { if (!arrastou.current) ir(parada === 'baixa' ? 'meia' : parada === 'meia' ? 'cheia' : 'baixa') }}
        />
        {topo}
      </motion.div>
      <div className="folha-corpo">{children}</div>
    </motion.section>
  )
}
