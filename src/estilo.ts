import type { FeatureCollection } from 'geojson'
import type { LayerSpecification, StyleSpecification } from 'maplibre-gl'
import type { Tema } from './estado'
import { divisa, fora } from './geo'

export const CORES = {
  escuro: { alvo: '#4cd094', parcial: '#ffd27a', completa: '#7d8f86', no: '#f3faf6', contorno: '#0c1210', numero: '#0c1210', chao: '#121a17', agua: '#0a1c22', mato: '#13201a', predio: '#1f2b26', via: '#25312c', viaMaior: '#33423b', capa: '#0f1613', cidade: '#e9f2ed', bairro: '#93a59b', rua: '#7d8f86', halo: '#0c1210', veu: '#0a100e', baixa: '#1f5a40' },
  claro: { alvo: '#176e4a', parcial: '#b86a00', completa: '#8a9a92', no: '#12201a', contorno: '#ffffff', numero: '#ffffff', chao: '#eef2ef', agua: '#bcd9e0', mato: '#dcebe0', predio: '#d3dcd7', via: '#ffffff', viaMaior: '#ffffff', capa: '#d5dcd8', cidade: '#12201a', bairro: '#5d6f66', rua: '#6b7c73', halo: '#ffffff', veu: '#dfe6e2', baixa: '#a5d6bd' },
}
export type Dados = { area: FeatureCollection; pontos: FeatureCollection; colunas: FeatureCollection; aberta: FeatureCollection }

export function montarEstilo(tema: Tema, relevo: boolean, d: Dados): StyleSpecification {
  const c = CORES[tema]
  const largura = (a: number, b: number) => ['interpolate', ['exponential', 1.5], ['zoom'], 8, a, 18, b]
  const vias = (id: string, classes: string[], minzoom: number, cor: string, a: number, b: number) => [
    { id: `${id}-capa`, type: 'line', source: 'ruas', 'source-layer': 'transportation', minzoom, filter: ['in', ['get', 'class'], ['literal', classes]], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': c.capa, 'line-width': largura(a + 0.8, b + 3) } },
    { id, type: 'line', source: 'ruas', 'source-layer': 'transportation', minzoom, filter: ['in', ['get', 'class'], ['literal', classes]], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': cor, 'line-width': largura(a, b) } },
  ]
  const nome = ['get', 'name']
  const rotulo = (id: string, classes: string[], tamanho: unknown, cor: string, minzoom: number, maxzoom: number, fonte = 'Noto Sans Regular') => ({
    id, type: 'symbol', source: 'ruas', 'source-layer': 'place', minzoom, maxzoom, filter: ['in', ['get', 'class'], ['literal', classes]],
    layout: { 'text-field': nome, 'text-font': [fonte], 'text-size': tamanho, 'text-max-width': 8, 'symbol-sort-key': ['coalesce', ['get', 'rank'], 99] },
    paint: { 'text-color': cor, 'text-halo-color': c.halo, 'text-halo-width': 1.6, 'text-halo-blur': 0.4 },
  })
  const camadas = [
    { id: 'fundo', type: 'background', paint: { 'background-color': c.chao } },
    { id: 'mato', type: 'fill', source: 'ruas', 'source-layer': 'landcover', filter: ['in', ['get', 'class'], ['literal', ['wood', 'grass']]], paint: { 'fill-color': c.mato } },
    { id: 'parques', type: 'fill', source: 'ruas', 'source-layer': 'park', paint: { 'fill-color': c.mato } },
    { id: 'fora', type: 'fill', source: 'fora', paint: { 'fill-color': c.veu, 'fill-opacity': 0.72 } },
    { id: 'agua', type: 'fill', source: 'ruas', 'source-layer': 'water', paint: { 'fill-color': c.agua } },
    { id: 'rios', type: 'line', source: 'ruas', 'source-layer': 'waterway', minzoom: 9, paint: { 'line-color': c.agua, 'line-width': 1.4 } },
    { id: 'predios', type: 'fill', source: 'ruas', 'source-layer': 'building', minzoom: 14, layout: { visibility: relevo ? 'none' : 'visible' }, paint: { 'fill-color': c.predio } },
    ...vias('ruas-menores', ['minor', 'service', 'track'], 12.5, c.via, 0.2, 12),
    ...vias('avenidas', ['secondary', 'tertiary'], 10, c.via, 0.5, 18),
    ...vias('rodovias', ['motorway', 'trunk', 'primary'], 6, c.viaMaior, 1, 22),
    { id: 'divisa', type: 'line', source: 'divisa', paint: { 'line-color': c.alvo, 'line-width': 1.4, 'line-opacity': ['interpolate', ['linear'], ['zoom'], 9, 0.55, 11, 0] } },
    { id: 'area', type: 'fill', source: 'area', paint: { 'fill-color': c.alvo, 'fill-opacity': tema === 'escuro' ? 0.07 : 0.1 } },
    { id: 'area-borda', type: 'line', source: 'area', paint: { 'line-color': c.alvo, 'line-width': 2, 'line-opacity': 0.8 } },
    {
      id: 'nomes-ruas', type: 'symbol', source: 'ruas', 'source-layer': 'transportation_name', minzoom: 14,
      layout: { 'symbol-placement': 'line', 'text-field': nome, 'text-font': ['Noto Sans Regular'], 'text-size': 11.5 },
      paint: { 'text-color': c.rua, 'text-halo-color': c.chao, 'text-halo-width': 1.4 },
    },
    rotulo('bairros', ['suburb', 'neighbourhood', 'quarter', 'village'], 12, c.bairro, 11.5, 16),
    rotulo('vilas', ['town'], ['interpolate', ['linear'], ['zoom'], 7, 11, 12, 16], c.cidade, 7.5, 14),
    rotulo('cidades', ['city'], ['interpolate', ['linear'], ['zoom'], 5, 12, 12, 20], c.cidade, 5, 12.5, 'Noto Sans Bold'),
    {
      id: 'predios-3d', type: 'fill-extrusion', source: 'ruas', 'source-layer': 'building', minzoom: 14, layout: { visibility: relevo ? 'visible' : 'none' },
      paint: { 'fill-extrusion-color': c.predio, 'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 4], 'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0], 'fill-extrusion-opacity': 0.85 },
    },
    {
      // De perto as colunas somem e dão lugar aos pontos.
      id: 'colunas', type: 'fill-extrusion', source: 'colunas', maxzoom: 16, layout: { visibility: relevo ? 'visible' : 'none' },
      paint: { 'fill-extrusion-color': ['interpolate', ['linear'], ['get', 'v'], 0, c.baixa, 1, c.alvo], 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-opacity': 0.88 },
    },
    {
      id: 'grupos', type: 'circle', source: 'pontos', minzoom: relevo ? 16 : 0, filter: ['has', 'point_count'],
      paint: { 'circle-color': c.no, 'circle-radius': ['interpolate', ['linear'], ['sqrt', ['get', 'point_count']], 1.4, 12, 8, 19, 40, 32], 'circle-stroke-width': 4, 'circle-stroke-color': c.alvo, 'circle-stroke-opacity': 0.38 },
    },
    {
      id: 'grupos-numero', type: 'symbol', source: 'pontos', minzoom: relevo ? 16 : 0, filter: ['has', 'point_count'],
      layout: { 'text-field': ['number-format', ['get', 'point_count'], { locale: 'pt-BR' }], 'text-font': ['Noto Sans Bold'], 'text-size': 12.5, 'text-allow-overlap': true },
      paint: { 'text-color': c.numero },
    },
    {
      id: 'empresas', type: 'circle', source: 'pontos', minzoom: relevo ? 16 : 0, filter: ['!', ['has', 'point_count']],
      paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 11, 5, 17, 9], 'circle-color': ['match', ['get', 'classe'], 'alvo', c.alvo, 'parcial', c.parcial, c.completa], 'circle-stroke-width': 2, 'circle-stroke-color': c.contorno },
    },
    { id: 'aberta-halo', type: 'circle', source: 'aberta', paint: { 'circle-radius': 22, 'circle-color': c.no, 'circle-opacity': 0.25 } },
    { id: 'aberta', type: 'circle', source: 'aberta', paint: { 'circle-radius': 8, 'circle-color': c.no, 'circle-stroke-width': 3, 'circle-stroke-color': c.alvo } },
  ] as unknown as LayerSpecification[]
  return {
    version: 8, glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf', transition: { duration: 300, delay: 0 },
    light: { anchor: 'viewport', color: '#ffffff', intensity: 0.35, position: [1.3, 210, 35] },
    sources: {
      ruas: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' },
      fora: { type: 'geojson', data: fora }, divisa: { type: 'geojson', data: divisa, attribution: 'IBGE' },
      area: { type: 'geojson', data: d.area }, colunas: { type: 'geojson', data: d.colunas }, aberta: { type: 'geojson', data: d.aberta },
      pontos: { type: 'geojson', data: d.pontos, cluster: true, clusterRadius: 44, clusterMaxZoom: 15 },
    },
    layers: camadas,
  }
}
