import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { RELIEF } from '../core/model.js';
import { formatKmRange, formatMeters, formatSignedPct } from '../core/format.js';
import { renderReliefBadge, renderReliefSvg } from './relief-icon.js';

function reliefLineClass(relief) {
  if (relief === RELIEF.SUBIDA) return 'relief-up';
  if (relief === RELIEF.DESCIDA) return 'relief-down';
  return 'relief-flat';
}

export function mountMapView(container, store) {
  container.className = 'map-container-wrap';
  container.innerHTML = `
    <div id="route-map" class="leaflet-map-box" role="region" aria-label="Mapa do percurso por relevo"></div>
    <div class="map-legend" aria-label="Legenda do relevo">
      ${renderReliefBadge(RELIEF.SUBIDA)}
      ${renderReliefBadge(RELIEF.DESCIDA)}
      ${renderReliefBadge(RELIEF.PLANO)}
    </div>
    <div id="map-seg-chips" class="map-chips" role="group" aria-label="Selecionar trecho no mapa"></div>
    <div id="map-selection-info" class="selection-info-box num" aria-live="polite"></div>
  `;

  const mapEl = container.querySelector('#route-map');
  const chipsEl = container.querySelector('#map-seg-chips');
  const infoEl = container.querySelector('#map-selection-info');

  const map = L.map(mapEl, {
    zoomControl: true,
    scrollWheelZoom: false,
  });

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap',
    maxZoom: 19,
  }).addTo(map);

  const routeLayerGroup = L.layerGroup().addTo(map);
  let polylinesBySeg = new Map();
  let haloLayer = null;
  let lastPlanRendered = null;
  let lastBounds = null;
  let needsFit = false;

  const ro = new ResizeObserver(() => {
    requestAnimationFrame(() => {
      map.invalidateSize({ animate: false });
      if (needsFit && lastBounds && mapEl.clientWidth > 0 && mapEl.clientHeight > 0) {
        map.fitBounds(lastBounds, { padding: [36, 54], animate: false });
        needsFit = false;
      }
    });
  });
  ro.observe(mapEl);

  function renderPlanGeometry(plan) {
    routeLayerGroup.clearLayers();
    polylinesBySeg = new Map();
    haloLayer = null;

    const allCoords = [];
    plan.segments.forEach((seg) => {
      if (!seg.coords || seg.coords.length === 0) return;
      allCoords.push(...seg.coords);

      const line = L.polyline(seg.coords, {
        weight: 6,
        opacity: 0.92,
        lineCap: 'round',
        lineJoin: 'round',
        className: reliefLineClass(seg.relief),
      });

      line.on('click', () => {
        const cur = store.getState().selectedSegment;
        store.setState({ selectedSegment: cur === seg.n ? null : seg.n });
      });

      line.addTo(routeLayerGroup);
      polylinesBySeg.set(seg.n, { line, relief: seg.relief, coords: seg.coords });
    });

    const firstCoord = plan.segments[0]?.coords?.[0];
    const lastSeg = plan.segments[plan.segments.length - 1];
    const lastCoord = lastSeg?.coords?.[lastSeg.coords.length - 1];

    if (firstCoord) {
      const startIcon = L.divIcon({
        className: '',
        html: `<span class="map-pin-badge"><span class="map-pin-pulse" aria-hidden="true"></span><span>${plan.isLoop ? 'Largada/Chegada' : 'Largada'}</span></span>`,
        iconSize: [122, 26],
        iconAnchor: [61, 13],
      });
      L.marker(firstCoord, { icon: startIcon, interactive: false }).addTo(routeLayerGroup);
    }

    if (!plan.isLoop && lastCoord) {
      const endIcon = L.divIcon({
        className: '',
        html: `<span class="map-pin-badge">Chegada</span>`,
        iconSize: [74, 26],
        iconAnchor: [37, 13],
      });
      L.marker(lastCoord, { icon: endIcon, interactive: false }).addTo(routeLayerGroup);
    }

    if (allCoords.length >= 2) {
      lastBounds = L.latLngBounds(allCoords);
      needsFit = true;
      if (mapEl.clientWidth > 0 && mapEl.clientHeight > 0) {
        map.invalidateSize({ animate: false });
        map.fitBounds(lastBounds, { padding: [36, 54], animate: false });
        needsFit = false;
      }
    }
  }

  function renderSelection(state) {
    const { plan, selectedSegment } = state;
    if (!plan) return;

    if (haloLayer) {
      routeLayerGroup.removeLayer(haloLayer);
      haloLayer = null;
    }

    const selectedEntry = selectedSegment ? polylinesBySeg.get(selectedSegment) : null;
    if (selectedEntry) {
      haloLayer = L.polyline(selectedEntry.coords, {
        weight: 13,
        opacity: 0.95,
        lineCap: 'round',
        lineJoin: 'round',
        interactive: false,
        className: 'relief-halo',
      }).addTo(routeLayerGroup);
    }

    polylinesBySeg.forEach(({ line }, segNum) => {
      const isSel = segNum === selectedSegment;
      line.setStyle({
        weight: isSel ? 8 : 6,
        opacity: selectedSegment && !isSel ? 0.5 : 0.96,
      });
      if (isSel) {
        line.bringToFront();
      }
    });

    chipsEl.innerHTML = plan.segments
      .map((seg) => {
        const isSel = seg.n === selectedSegment;
        return `
          <button
            type="button"
            class="chip-btn num"
            data-seg="${seg.n}"
            aria-pressed="${String(isSel)}"
          >
            Trecho ${seg.n}
          </button>
        `;
      })
      .join('');

    const active = plan.segments.find((s) => s.n === selectedSegment);
    if (active) {
      infoEl.innerHTML = `
        <strong>Trecho ${active.n}</strong> · Km ${formatKmRange(active.kmStart, active.kmEnd)} ·
        ${renderReliefSvg(active.relief, 14)} <strong>${active.relief}</strong> ·
        ${formatMeters(active.dist)} · ${formatSignedPct(active.inc, 1)}
      `;
    } else {
      infoEl.textContent = 'Toque ou selecione um trecho no mapa ou nos botões acima para ver os detalhes.';
    }
  }

  chipsEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-seg]');
    if (!btn) return;
    const segNum = Number(btn.dataset.seg);
    const cur = store.getState().selectedSegment;
    store.setState({ selectedSegment: cur === segNum ? null : segNum });
  });

  let prevSel = undefined;
  store.subscribe((state) => {
    if (!state.plan) return;
    if (state.plan !== lastPlanRendered) {
      lastPlanRendered = state.plan;
      renderPlanGeometry(state.plan);
      prevSel = undefined;
    }
    if (state.selectedSegment !== prevSel) {
      prevSel = state.selectedSegment;
      renderSelection(state);
    }
  });

  if (store.getState().plan) {
    lastPlanRendered = store.getState().plan;
    renderPlanGeometry(store.getState().plan);
    renderSelection(store.getState());
  }
}
