import { useDeferredValue, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { create } from 'zustand'
import { useEstado } from './estado'
import { SEM_FILTRO, filtrarVagas, indexar, type Chip, type Dados, type FiltrosVagas, type Termos, type Vaga } from './vagas'

type Salvas = Record<string, Vaga>
const lerSalvas = (): Salvas => { try { return JSON.parse(localStorage.getItem('vagas-salvas') ?? '{}') ?? {} } catch { return {} } }
type E = {
  f: FiltrosVagas; aberta: string | null; salvas: Salvas
  filtrar: (p: Partial<FiltrosVagas>) => void; por: (c: Chip) => void; tirar: (c: Chip) => void; abrir: (id: string | null) => void; salvar: (v: Vaga) => void
}
export const useVagas = create<E>((set, get) => ({
  f: SEM_FILTRO, aberta: null, salvas: lerSalvas(),
  // Mudar de cidade desfaz a escolha de um ponto do mapa.
  filtrar: (p) => set((e) => ({ f: { ...e.f, ...('cidade' in p && !('lugar' in p) ? { lugar: null } : {}), ...p }, aberta: null })),
  por: (c) => set((e) => ({ aberta: null, f: { ...e.f, texto: '', chips: e.f.chips.some((x) => x.tipo === c.tipo && x.valor === c.valor) ? e.f.chips : [...e.f.chips, c] } })),
  tirar: (c) => set((e) => ({ aberta: null, f: { ...e.f, chips: e.f.chips.filter((x) => x !== c) } })),
  abrir: (aberta) => set({ aberta }),
  salvar: (v) => {
    const salvas = { ...get().salvas }
    if (salvas[v.id]) delete salvas[v.id]; else salvas[v.id] = v
    set({ salvas })
    try { localStorage.setItem('vagas-salvas', JSON.stringify(salvas)) } catch { useEstado.getState().definir({ aviso: 'O navegador não deixou salvar esta vaga.' }) }
  },
}))

const buscarJson = async <T,>(arquivo: string): Promise<T> => {
  const r = await fetch(`./dados/${arquivo}`, { cache: 'no-cache' })
  if (!r.ok) throw new Error(arquivo)
  return r.json() as Promise<T>
}
const NADA: Vaga[] = []
/** As vagas só são baixadas quando a aba é aberta; as palavras das descrições chegam logo depois. */
export function useIndice() {
  const ligado = useEstado((e) => e.modo === 'vagas')
  const dados = useQuery({ queryKey: ['vagas'], queryFn: () => buscarJson<Dados>('vagas.json'), enabled: ligado })
  const termos = useQuery({ queryKey: ['termos'], queryFn: () => buscarJson<Termos>('termos.json'), enabled: ligado && !!dados.data })
  const indice = useMemo(() => indexar(dados.data?.vagas ?? NADA, termos.data ?? null), [dados.data, termos.data])
  return { indice, dados: dados.data, erro: dados.isError, repetir: dados.refetch }
}
type Resultado = ReturnType<typeof filtrarVagas>
// Vários painéis pedem o mesmo resultado: guarda o último para calcular uma vez só.
let ultimo: { ix: unknown; f: unknown; r: Resultado } | null = null
let ultimoIndice: { v: unknown; t: unknown; r: ReturnType<typeof indexar> } | null = null
export function useVisiveis() {
  const { indice: meu, dados, erro, repetir } = useIndice()
  const indice = useMemo(() => {
    if (ultimoIndice?.v !== meu.vagas || ultimoIndice.t !== meu.termos) ultimoIndice = { v: meu.vagas, t: meu.termos, r: meu }
    return ultimoIndice.r
  }, [meu])
  const f = useDeferredValue(useVagas((e) => e.f))
  const r = useMemo(() => {
    if (ultimo?.ix !== indice || ultimo.f !== f) ultimo = { ix: indice, f, r: filtrarVagas(indice, f) }
    return ultimo.r
  }, [indice, f])
  return { ...r, filtros: f, indice, dados, erro, repetir }
}
