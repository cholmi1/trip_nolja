// 작업판의 지도. OpenFreeMap의 무료 지도를 MapLibre로 그린다.
import * as maplibregl from 'maplibre-gl';
import WORKER from 'worker:maplibre';
import { DAY } from './colors.js';
export { DAY };
let ready;
const style = () => ready || (ready = fetch('https://tiles.openfreemap.org/styles/liberty').then(r => { if (!r.ok) throw new Error('지도 응답 ' + r.status); return r.json(); }).then(s => {
  s.layers.forEach(l => { const f = l.layout && l.layout['text-field']; if (f && /name/.test(JSON.stringify(f))) l.layout['text-field'] = ['coalesce', ['get', 'name:ko'], ['get', 'name:en'], ['get', 'name']]; });
  return s;
}).catch(e => { ready = null; throw e; }));
export async function createMap(el, { center, onPick, still }) {
  maplibregl.setWorkerUrl(URL.createObjectURL(new Blob([WORKER], { type: 'text/javascript' })));
  const map = new maplibregl.Map({ container: el, style: await style(), center: [center.lon, center.lat], zoom: 11.5, pitch: 38, attributionControl: { compact: true }, locale: { 'NavigationControl.ZoomIn': '확대', 'NavigationControl.ZoomOut': '축소', 'NavigationControl.ResetBearing': '북쪽을 위로' } });
  map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');
  await new Promise((ok, no) => { map.once('load', ok); setTimeout(() => no(new Error('지도를 불러오는 시간이 너무 깁니다')), 25000); });
  map.addSource('route', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({ id: 'route-off', type: 'line', source: 'route', filter: ['!', ['get', 'on']], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['get', 'color'], 'line-width': 2.5, 'line-opacity': 0.4 } });
  map.addLayer({ id: 'route-case', type: 'line', source: 'route', filter: ['get', 'on'], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#fff', 'line-width': 9 } });
  map.addLayer({ id: 'route-on', type: 'line', source: 'route', filter: ['get', 'on'], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['get', 'color'], 'line-width': 5 } });
  el.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show');
  let marks = [], sig = '';
  const pad = () => innerWidth < 860 ? 44 : { top: 80, bottom: 70, left: 70, right: 80 };
  return {
    map,
    draw(days, active, sel, base) {
      const feats = [], pts = [];
      marks.forEach(m => m.remove()); marks = [];
      days.forEach((d, n) => {
        const on = active === n, color = DAY[n % DAY.length], c = d.map(p => [p.lon, p.lat]);
        if (c.length > 1) feats.push({ type: 'Feature', properties: { on, color }, geometry: { type: 'LineString', coordinates: c } });
        d.forEach((p, k) => {
          const b = document.createElement('button'); b.type = 'button'; b.className = 'mark' + (on ? ' on' : '') + (p.eat ? ' eat' : '') + (p.id === sel ? ' sel' : ''); b.style.setProperty('--c', color); b.textContent = on ? k + 1 : ''; b.setAttribute('aria-label', `${n + 1}일차 ${k + 1}번 ${p.name}`);
          b.addEventListener('click', e => { e.stopPropagation(); onPick(n, p.id); });
          marks.push(new maplibregl.Marker({ element: b }).setLngLat([p.lon, p.lat]).addTo(map));
          if (on) pts.push([p.lon, p.lat]);
        });
      });
      if (base) { const h = document.createElement('span'); h.className = 'homem' + (base.guess ? ' g' : ''); h.textContent = '숙소'; h.title = base.name; marks.push(new maplibregl.Marker({ element: h }).setLngLat([base.lon, base.lat]).addTo(map)); }
      map.getSource('route').setData({ type: 'FeatureCollection', features: feats });
      const s = active + '|' + el.clientWidth + '|' + pts.join(';');
      if (pts.length && s !== sig) { const b = new maplibregl.LngLatBounds(pts[0], pts[0]); pts.forEach(p => b.extend(p)); map.fitBounds(b, { padding: pad(), maxZoom: 15, pitch: 38, duration: still ? 0 : 1100 }); }
      sig = s;
    },
    go(p) { map[still ? 'jumpTo' : 'flyTo']({ center: [p.lon, p.lat], zoom: Math.max(map.getZoom(), 14.6), pitch: 52, speed: 1.1 }); },
    resize() { map.resize(); }, remove() { map.remove(); }
  };
}
