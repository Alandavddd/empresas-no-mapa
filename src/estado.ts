import { create } from 'zustand'
import type { Empresa, Filtros, Marca, Marcas } from './empresas'
import { buscarEmpresas, cidadeDe } from './rede'
import { noRS } from './geo'

export type Tema = 'claro' | 'escuro'
export type Modo = 'empresas' | 'vagas'
type Busca = { lat: number; lon: number; raio: number; cidade: string; cortada: boolean }
type Estado = {
  tema: Tema; relevo: boolean; modo: Modo
  centro: { lat: number; lon: number }; raio: number
  fase: 'inicio' | 'buscando' | 'pronto' | 'erro'
  empresas: Empresa[]; busca: Busca | null
  filtros: Filtros; marcas: Marcas; aberta: string | null; aviso: string
  voo: { lon: number; lat: number; zoom?: number; n: number } | null
  definir: (p: Partial<Pick<Estado, 'relevo' | 'raio' | 'aberta' | 'aviso'>>) => void
  mover: (lat: number, lon: number) => void
  filtrar: (p: Partial<Filtros>) => void
  marcar: (e: Empresa, p: Partial<Omit<Marca, 'empresa'>>) => void
  voar: (lon: number, lat: number, zoom?: number) => void
  trocarTema: () => void
  trocarModo: (m: Modo) => void
  buscar: () => Promise<void>
}

const guardar = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); return true } catch { return false } }
const lerGuardado = <T,>(k: string, padrao: T): T => { try { return JSON.parse(localStorage.getItem(k) ?? 'null') ?? padrao } catch { return padrao } }

export const FILTROS: Filtros = { site: 'sem', instagram: 'sem', telefone: false, semRedes: true, ramo: null }
let controle: AbortController | null = null

export const useEstado = create<Estado>((set, get) => ({
  tema: document.documentElement.dataset.tema === 'claro' ? 'claro' : 'escuro',
  relevo: false,
  modo: lerGuardado<Modo>('modo', 'empresas') === 'vagas' ? 'vagas' : 'empresas',
  centro: lerGuardado('centro', { lat: -30.0302, lon: -51.2287 }),
  raio: 1000, fase: 'inicio', empresas: [], busca: null,
  filtros: FILTROS, marcas: lerGuardado<Marcas>('marcas', {}), aberta: null, aviso: '', voo: null,
  definir: (p) => set(p),
  mover: (lat, lon) => {
    if (!noRS(lon, lat)) return set({ aviso: 'Por enquanto, só dá para buscar no Rio Grande do Sul.' })
    guardar('centro', { lat, lon })
    set({ centro: { lat, lon }, aviso: '' })
  },
  filtrar: (p) => set((e) => ({ filtros: { ...e.filtros, ...p } })),
  marcar: (empresa, p) => {
    const nova: Marca = { ...get().marcas[empresa.id], ...p, empresa }
    const marcas = { ...get().marcas }
    if (nova.site === undefined && nova.instagram === undefined && !nova.situacao && !nova.nota) delete marcas[empresa.id]
    else marcas[empresa.id] = nova
    set({ marcas, ...(!guardar('marcas', marcas) && { aviso: 'O navegador não deixou salvar suas marcações.' }) })
  },
  voar: (lon, lat, zoom) => set((e) => ({ voo: { lon, lat, zoom, n: (e.voo?.n ?? 0) + 1 } })),
  trocarTema: () => {
    const tema: Tema = get().tema === 'escuro' ? 'claro' : 'escuro'
    document.documentElement.dataset.tema = tema
    try { localStorage.setItem('tema', tema) } catch { /* navegação privada */ }
    set({ tema })
  },
  trocarModo: (modo) => { guardar('modo', modo); set({ modo, aviso: '', voo: null }) },
  buscar: async () => {
    controle?.abort()
    const meu = (controle = new AbortController())
    const { centro: { lat, lon }, raio } = get()
    set({ fase: 'buscando', aberta: null, aviso: '' })
    try {
      const { lista, cidade, cortada } = await buscarEmpresas(lat, lon, raio, cidadeDe(lat, lon, meu.signal), meu.signal)
      if (controle !== meu) return
      set((e) => ({
        fase: 'pronto', empresas: lista, busca: { lat, lon, raio, cidade, cortada },
        filtros: { ...e.filtros, ramo: lista.some((x) => x.ramo === e.filtros.ramo) ? e.filtros.ramo : null },
      }))
    } catch { if (controle === meu) set({ fase: 'erro' }) }
  },
}))
