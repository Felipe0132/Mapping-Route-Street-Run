import { formatKmRange, formatMeters, formatSignedPct } from '../core/format.js';
import { renderReliefBadge } from './relief-icon.js';

export function mountSegmentsTab(container, store) {
  container.innerHTML = `<div id="tech-table-wrap" class="tech-table-wrap"></div>`;
  const wrap = container.querySelector('#tech-table-wrap');

  function render(state) {
    const { plan, selectedSegment } = state;
    if (!plan) return;

    const rows = plan.segments
      .map((seg) => {
        const isSel = selectedSegment === seg.n;
        return `
          <tr class="${isSel ? 'is-selected' : ''}">
            <td>
              <button
                type="button"
                class="btn-seg-select num"
                data-seg="${seg.n}"
                aria-pressed="${String(isSel)}"
              >#${seg.n}</button>
            </td>
            <td class="num">${formatKmRange(seg.kmStart, seg.kmEnd)}</td>
            <td>${renderReliefBadge(seg.relief)}</td>
            <td class="num">${formatMeters(seg.dist)}</td>
            <td class="num">${formatSignedPct(seg.inc, 1)}</td>
            <td class="num">${formatSignedPct(seg.adjustPct, 1)}</td>
          </tr>
        `;
      })
      .join('');

    wrap.innerHTML = `
      <table class="tech-table">
        <caption class="sr-only">Consulta técnica dos segmentos do percurso</caption>
        <thead>
          <tr>
            <th scope="col">Trecho</th>
            <th scope="col">Intervalo (km)</th>
            <th scope="col">Relevo</th>
            <th scope="col">Distância</th>
            <th scope="col">Inclinação média</th>
            <th scope="col">Ajuste (%)</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    `;
  }

  wrap.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-seg]');
    if (!btn) return;
    const segNum = Number(btn.dataset.seg);
    const cur = store.getState().selectedSegment;
    store.setState({ selectedSegment: cur === segNum ? null : segNum });
  });

  let prevPlan = null;
  let prevSel = undefined;
  store.subscribe((state) => {
    if (!state.plan) return;
    if (state.plan !== prevPlan || state.selectedSegment !== prevSel) {
      prevPlan = state.plan;
      prevSel = state.selectedSegment;
      render(state);
    }
  });

  render(store.getState());
}
