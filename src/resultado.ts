import { useMemo } from 'react'
import { passa, temInstagram, temSite, type Empresa, type Marca } from './empresas'
import { useEstado } from './estado'

export function useResultado() {
  const { empresas, filtros, marcas } = useEstado()
  return useMemo(() => {
    const semRamo = empresas.filter((e) => passa(e, filtros, marcas[e.id], true))
    const contagem = new Map<string, number>()
    for (const e of semRamo) contagem.set(e.ramo, (contagem.get(e.ramo) ?? 0) + 1)
    if (filtros.ramo && !contagem.has(filtros.ramo)) contagem.set(filtros.ramo, 0)
    const salvas = Object.values(marcas).filter((m) => m.situacao || m.nota).map((m) => m.empresa)
    return {
      // Com telefone primeiro: são as que dá para chamar já.
      visiveis: semRamo.filter((e) => !filtros.ramo || e.ramo === filtros.ramo)
        .sort((a, b) => Number(b.telefones.length > 0) - Number(a.telefones.length > 0) || a.nome.localeCompare(b.nome, 'pt-BR')),
      ramos: [...contagem].sort((a, b) => b[1] - a[1]),
      salvas,
      porId: new Map([...Object.values(marcas).map((m) => m.empresa), ...empresas].map((e) => [e.id, e])),
    }
  }, [empresas, filtros, marcas])
}

export function classe(e: Empresa, m?: Marca) {
  const n = Number(temSite(e, m)) + Number(temInstagram(e, m))
  return n === 0 ? 'alvo' : n === 1 ? 'parcial' : 'completa'
}
