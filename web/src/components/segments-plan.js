import {
  formatDuration,
  formatKmRange,
  formatMeters,
  formatPace,
  formatSignedPct,
} from '../core/format.js';
import { RELIEF } from '../core/model.js';
import { getReliefClass, renderReliefBadge, renderReliefSvg } from './relief-icon.js';

function reliefRowClass(relief) {
  if (relief === RELIEF.SUBIDA) return 'relief-row-up';
  if (relief === RELIEF.DESCIDA) return 'relief-row-down';
  return 'relief-row-flat';
}

export function mountSegmentsPlan(container, store) {
  container.className = 'card segments-plan-card';
  container.innerHTML = `
    <h3>Ritmos recomendados por trecho</h3>
    <div id="segments-desktop-wrap" class="segments-desktop"></div>
    <div id="segments-mobile-wrap" class="segments-mobile"></div>
  `;

  const desktopWrap = container.querySelector('#segments-desktop-wrap');
  const mobileWrap = container.querySelector('#segments-mobile-wrap');

  let expandedSet = new Set();
  let lastPlanRef = null;

  function selectSegment(segNum, { scrollToExplore = false } = {}) {
    const current = store.getState().selectedSegment;
    const next = !scrollToExplore && current === segNum ? null : segNum;
    store.setState({ selectedSegment: next });
    if (scrollToExplore) {
      const exploreEl = document.getElementById('explore-section');
      if (exploreEl) {
        exploreEl.scrollIntoView({ block: 'start' });
      }
    }
  }

  function render(state) {
    const { plan, selectedSegment } = state;
    if (!plan) return;

    if (plan !== lastPlanRef) {
      lastPlanRef = plan;
      expandedSet = new Set();
    }

    const totalRange = formatKmRange(0, plan.totals.dist / 1000.0);
    const totalDistStr = formatMeters(plan.totals.dist);
    const totalAdjStr = formatSignedPct(plan.totals.adjustPct, 1);
    const totalPaceStr = `${formatPace(plan.totals.avgPaceSec)} min/km`;
    const totalTimeStr = formatDuration(plan.totals.timeSec);

    const rowsHtml = plan.segments
      .map((seg) => {
        const isSel = selectedSegment === seg.n;
        const range = formatKmRange(seg.kmStart, seg.kmEnd);
        const barWidthPct = Math.min(100, Math.max(4, (Math.abs(seg.adjustPct) / 50) * 100));
        const rCls = reliefRowClass(seg.relief);
        const bCls = getReliefClass(seg.relief);
        return `
          <tr class="${rCls} ${isSel ? 'is-selected' : ''}" data-seg="${seg.n}">
            <td>
              <button
                type="button"
                class="btn-seg-select num"
                data-action="select-seg"
                data-seg="${seg.n}"
                aria-pressed="${String(isSel)}"
                aria-label="Ver trecho ${seg.n} (${range} km) no mapa e no gráfico"
              >
                #${seg.n}
              </button>
            </td>
            <td class="num">${range}</td>
            <td>${renderReliefBadge(seg.relief)}</td>
            <td class="col-num num">${formatMeters(seg.dist)}</td>
            <td class="col-num num">${formatSignedPct(seg.inc, 1)}</td>
            <td class="col-num num">
              <span class="adjust-cell-wrap">
                <span class="adjust-bar-track" aria-hidden="true">
                  <span class="adjust-bar-fill ${bCls}" style="width: ${barWidthPct.toFixed(0)}%;"></span>
                </span>
                <span>${formatSignedPct(seg.adjustPct, 1)}</span>
              </span>
            </td>
            <td class="col-num num"><span class="pace-pill">${formatPace(seg.paceSec)} min/km</span></td>
            <td class="col-num num">${formatDuration(seg.timeSec)}</td>
          </tr>
        `;
      })
      .join('');

    desktopWrap.innerHTML = `
      <table class="plan-table">
        <caption class="sr-only">
          Plano de ritmo recomendado por trecho da corrida
        </caption>
        <thead>
          <tr>
            <th scope="col">Trecho</th>
            <th scope="col">Intervalo (km)</th>
            <th scope="col">Relevo</th>
            <th scope="col" class="col-num">Distância</th>
            <th scope="col" class="col-num">Inclinação média</th>
            <th scope="col" class="col-num">Ajuste sobre o pace base</th>
            <th scope="col" class="col-num">Pace sugerido</th>
            <th scope="col" class="col-num">Tempo no trecho</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
        <tfoot>
          <tr>
            <td>Total do percurso</td>
            <td class="num">${totalRange}</td>
            <td>—</td>
            <td class="col-num num">${totalDistStr}</td>
            <td class="col-num">—</td>
            <td class="col-num num">${totalAdjStr}</td>
            <td class="col-num num">${totalPaceStr}</td>
            <td class="col-num num">${totalTimeStr}</td>
          </tr>
        </tfoot>
      </table>
    `;

    const compactRowsHtml = plan.segments
      .map((seg) => {
        const isSel = selectedSegment === seg.n;
        const isOpen = expandedSet.has(seg.n);
        const range = formatKmRange(seg.kmStart, seg.kmEnd);
        const detailId = `seg-compact-detail-${seg.n}`;

        return `
          <tr class="compact-row ${reliefRowClass(seg.relief)} ${isSel ? 'is-selected' : ''} ${isOpen ? 'is-open' : ''}" data-seg="${seg.n}">
            <td class="compact-km-cell">
              <button
                type="button"
                class="compact-toggle"
                data-action="toggle-acc"
                data-seg="${seg.n}"
                aria-expanded="${String(isOpen)}"
                aria-controls="${detailId}"
                aria-label="Trecho ${seg.n}, km ${range}, ${seg.relief}, ${formatPace(seg.paceSec)} minutos por km. ${isOpen ? 'Ocultar' : 'Mostrar'} detalhes"
              >
                <span class="seg-num-pill num" aria-hidden="true">${seg.n}</span>
                <span class="compact-km-text" aria-hidden="true">
                  <span class="compact-km-range num">${range}</span>
                  <span class="compact-relief ${getReliefClass(seg.relief)}">${renderReliefSvg(seg.relief, 12)} ${seg.relief}</span>
                </span>
                <span class="seg-chevron" aria-hidden="true">▾</span>
              </button>
            </td>
            <td class="compact-pace-cell">
              <span class="pace-pill num">${formatPace(seg.paceSec)} <small>min/km</small></span>
            </td>
          </tr>
          <tr id="${detailId}" class="compact-detail-row ${reliefRowClass(seg.relief)}" ${isOpen ? '' : 'hidden'}>
            <td colspan="2">
              <div class="compact-detail-grid">
                <div>
                  <div class="seg-detail-label">Distância</div>
                  <div class="seg-detail-value num">${formatMeters(seg.dist)}</div>
                </div>
                <div>
                  <div class="seg-detail-label">Inclinação média</div>
                  <div class="seg-detail-value num">${formatSignedPct(seg.inc, 1)}</div>
                </div>
                <div>
                  <div class="seg-detail-label">Ajuste sobre pace base</div>
                  <div class="seg-detail-value num">${formatSignedPct(seg.adjustPct, 1)}</div>
                </div>
                <div>
                  <div class="seg-detail-label">Tempo previsto</div>
                  <div class="seg-detail-value num">${formatDuration(seg.timeSec)}</div>
                </div>
                <div class="seg-accordion-actions">
                  <button
                    type="button"
                    class="btn-secondary"
                    data-action="view-on-map"
                    data-seg="${seg.n}"
                    style="width: 100%;"
                  >
                    Ver trecho ${seg.n} no mapa e no gráfico
                  </button>
                </div>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');

    mobileWrap.innerHTML = `
      <table class="plan-table-compact">
        <caption class="sr-only">Plano de ritmo por trecho (km e pace). Toque em um trecho para ver detalhes.</caption>
        <thead>
          <tr>
            <th scope="col">Km</th>
            <th scope="col" class="col-num">Pace sugerido</th>
          </tr>
        </thead>
        <tbody>${compactRowsHtml}</tbody>
        <tfoot>
          <tr>
            <td class="num">Total · ${totalRange}</td>
            <td class="col-num num">${totalPaceStr} · ${totalTimeStr}</td>
          </tr>
        </tfoot>
      </table>
    `;
  }

  desktopWrap.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action="select-seg"]');
    if (!btn) return;
    const segNum = Number(btn.dataset.seg);
    selectSegment(segNum);
  });

  mobileWrap.addEventListener('click', (e) => {
    const accBtn =
      e.target.closest('[data-action="toggle-acc"]') ||
      e.target.closest('tr.compact-row')?.querySelector('[data-action="toggle-acc"]');
    if (accBtn) {
      const segNum = Number(accBtn.dataset.seg);
      if (expandedSet.has(segNum)) {
        expandedSet.delete(segNum);
      } else {
        expandedSet.add(segNum);
      }
      render(store.getState());
      const refocus = mobileWrap.querySelector(`[data-action="toggle-acc"][data-seg="${segNum}"]`);
      if (refocus) refocus.focus({ preventScroll: true });
      return;
    }

    const mapBtn = e.target.closest('[data-action="view-on-map"]');
    if (mapBtn) {
      const segNum = Number(mapBtn.dataset.seg);
      selectSegment(segNum, { scrollToExplore: true });
    }
  });

  let prevPlan = null;
  let prevSel = undefined;
  store.subscribe((state) => {
    if (state.plan !== prevPlan || state.selectedSegment !== prevSel) {
      prevPlan = state.plan;
      prevSel = state.selectedSegment;
      render(state);
    }
  });

  render(store.getState());
}
