import { useEffect, useMemo, useRef, useState } from 'react'
import { AttributionControl, Map as MapaGL, setWorkerUrl, type GeoJSONSource } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'
import type { FeatureCollection, Point } from 'geojson'
import { useEstado } from './estado'
import { useVagas, useVisiveis } from './estadoVagas'
import { LIMITES_RS, circulo, colunas, pontos, pontosVagas } from './geo'
import { montarEstilo, type Dados } from './estilo'
import { classe, useResultado } from './resultado'

setWorkerUrl(workerUrl)
const semMovimento = () => matchMedia('(prefers-reduced-motion: reduce)').matches
let instancia: MapaGL | null = null
export const mapaAtual = () => instancia

/** Espaço coberto pelos painéis, para centralizar no que está visível. */
function margens() {
  if (innerWidth < 860) return { top: 84, bottom: Math.round(innerHeight * 0.5), left: 24, right: 24 }
  return { top: 50, bottom: 100, left: 410, right: 410 }
}
/** Última lista de vagas desenhada, para enquadrar a cidade escolhida. */
let vagasNoMapa: { lon: number; lat: number }[] = []
const angulo = (relevo: boolean) => ({ pitch: relevo ? 55 : 0, bearing: relevo ? -16 : 0, duration: semMovimento() ? 0 : 900 })
function enquadrarVagas() {
  const { cidade } = useVagas.getState().f
  const [o, s, l, n] = cidade && vagasNoMapa.length
    ? vagasNoMapa.reduce(([a, b, c, d], { lon, lat }) => [Math.min(a, lon), Math.min(b, lat), Math.max(c, lon), Math.max(d, lat)] as [number, number, number, number], [180, 90, -180, -90] as [number, number, number, number]) : LIMITES_RS
  instancia?.fitBounds([[o, s], [l, n]], { padding: margens(), maxZoom: 13.5, ...angulo(useEstado.getState().relevo) })
}
export function enquadrar() {
  const { centro, raio, relevo, modo } = useEstado.getState()
  if (modo === 'vagas') return enquadrarVagas()
  const p = circulo(centro.lon, centro.lat, raio * 1.08, 4)
  instancia?.fitBounds([[p[3]![0]!, p[2]![1]!], [p[1]![0]!, p[0]![1]!]], { padding: margens(), ...angulo(relevo) })
}

export function Mapa() {
  const alvo = useRef<HTMLDivElement>(null)
  const [mapa, setMapa] = useState<MapaGL | null>(null)
  const [dica, setDica] = useState<{ x: number; y: number; titulo: string; texto: string } | null>(null)
  const { tema, relevo, centro, raio, aberta, voo, marcas, busca } = useEstado()
  const { visiveis, porId } = useResultado()
  const vagas = useEstado((e) => e.modo === 'vagas')
  const { visiveis: listaVagas, indice, filtros: { cidade } } = useVisiveis()
  const vagaAberta = useVagas((e) => e.aberta), salvas = useVagas((e) => e.salvas)
  const [zoom, setZoom] = useState(6)
  vagasNoMapa = listaVagas

  const dados = useMemo<Dados>(() => {
    const colecao = (features: FeatureCollection['features']): FeatureCollection => ({ type: 'FeatureCollection', features })
    if (vagas) {
      const v = vagaAberta ? listaVagas.find((x) => x.id === vagaAberta) ?? salvas[vagaAberta] : undefined
      // O hexágono tem sempre o mesmo tamanho na tela: de longe junta regiões, de perto separa quadras.
      const raioHex = (78_271 * Math.cos((30 * Math.PI) / 180) / 2 ** zoom) * 14
      return {
        area: colecao([]), pontos: pontosVagas(listaVagas), colunas: relevo ? colunas(listaVagas, -30, raioHex * 14) : colecao([]),
        aberta: colecao(v ? [{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [v.lon, v.lat] } }] : []),
      }
    }
    const e = aberta ? porId.get(aberta) : undefined
    return {
      area: { type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [circulo(centro.lon, centro.lat, raio)] } }] },
      pontos: pontos(visiveis, (x) => classe(x, marcas[x.id])),
      colunas: busca ? colunas(visiveis, busca.lat, busca.raio) : { type: 'FeatureCollection', features: [] },
      aberta: { type: 'FeatureCollection', features: e ? [{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [e.lon, e.lat] } }] : [] } as FeatureCollection,
    }
  }, [visiveis, porId, marcas, busca, centro, raio, aberta, vagas, vagaAberta, listaVagas, salvas, relevo, zoom])

  useEffect(() => {
    const m = new MapaGL({
      container: alvo.current!, style: montarEstilo(tema, relevo, dados), center: [centro.lon, centro.lat], zoom: 13,
      maxBounds: [[-76, -50], [-31, -8]], minZoom: 4, maxZoom: 19, maxPitch: 70, attributionControl: false, fadeDuration: 150,
    })
    m.addControl(new AttributionControl({ compact: true }), 'bottom-right')
    instancia = m
    m.once('load', () => { setMapa(m); enquadrar() })
    const perto = (p: { x: number; y: number }, f: number) =>
      m.queryRenderedFeatures([[p.x - f, p.y - f], [p.x + f, p.y + f]], { layers: ['grupos', 'empresas', 'colunas'] })
    m.on('mousemove', (ev) => {
      if (m.isMoving() || !m.isStyleLoaded()) return
      const a = perto(ev.point, 2)[0]
      const emVagas = useEstado.getState().modo === 'vagas'
      m.getCanvas().style.cursor = a ? 'pointer' : emVagas ? 'grab' : 'crosshair'
      if (!a) return setDica(null)
      const n = a.layer.id === 'empresas' ? 0 : a.properties.n, [um, varios] = emVagas ? ['vaga', 'vagas'] : ['empresa', 'empresas']
      setDica({ x: ev.point.x, y: ev.point.y, titulo: n ? `${n.toLocaleString('pt-BR')} ${n === 1 ? um : varios}` : a.properties.nome, texto: n && !a.properties.lugar ? 'Clique para aproximar' : a.properties.tipo })
    })
    m.on('zoomend', () => setZoom(Math.floor(m.getZoom())))
    m.on('mouseout', () => setDica(null))
    m.on('movestart', () => setDica(null))
    m.on('click', async (ev) => {
      setDica(null)
      const a = perto(ev.point, matchMedia('(hover: hover)').matches ? 3 : 12)[0]
      const emVagas = useEstado.getState().modo === 'vagas'
      if (!a) return emVagas ? undefined : useEstado.getState().mover(ev.lngLat.lat, ev.lngLat.lng)
      if (a.layer.id === 'empresas') return emVagas ? useVagas.getState().abrir(a.properties.id) : useEstado.getState().definir({ aberta: a.properties.id })
      if (a.properties.lugar) return useVagas.getState().filtrar({ lugar: a.properties.lugar })
      if (a.layer.id === 'colunas' && emVagas) return void m.easeTo({ center: ev.lngLat, zoom: Math.min(16.4, m.getZoom() + 2.5) })
      if (a.layer.id === 'colunas') return void m.easeTo({ center: ev.lngLat, zoom: 16.4 })
      const zoom = await (m.getSource('pontos') as GeoJSONSource).getClusterExpansionZoom(a.properties.cluster_id)
      m.easeTo({ center: (a.geometry as Point).coordinates as [number, number], zoom: zoom + 0.3 })
    })
    return () => { m.remove(); instancia = null }
  }, []) // eslint-disable-line

  useEffect(() => { mapa?.setStyle(montarEstilo(tema, relevo, dados), { diff: true }) }, [mapa, tema, relevo, dados])
  // Reenquadra ao trocar o raio, ao ligar o relevo e quando chega uma busca nova.
  useEffect(() => { if (mapa) enquadrar() }, [mapa, raio, relevo, busca, vagas, cidade, indice.vagas]) // eslint-disable-line
  useEffect(() => {
    if (!mapa || !voo) return
    const { top, bottom, left, right } = margens()
    mapa.flyTo({ center: [voo.lon, voo.lat], zoom: voo.zoom ?? mapa.getZoom(), duration: semMovimento() ? 0 : 1100, offset: [(left - right) / 2, (top - bottom) / 2] })
  }, [mapa, voo])

  return (
    <>
      <div ref={alvo} className="mapa" role="application" aria-label={vagas ? 'Mapa de vagas' : 'Mapa de empresas'} />
      {!mapa && <div className="mapa-carregando" role="status"><span className="girando" />Preparando o mapa</div>}
      {dica && (
        <div className="dica" style={{ transform: `translate(${dica.x > innerWidth - 260 ? dica.x - 236 : dica.x + 14}px, ${dica.y + 16}px)` }}>
          <strong>{dica.titulo}</strong><span>{dica.texto}</span>
        </div>
      )}
    </>
  )
}
