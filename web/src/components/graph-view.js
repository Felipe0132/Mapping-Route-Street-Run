import { RELIEF } from '../core/model.js';
import { formatKmRange, formatMeters, formatSignedPct } from '../core/format.js';
import { CSS_CHART_PALETTE } from './pace-elevation-chart.js';
import { getReliefSymbolText } from './relief-icon.js';

function colorForRelief(relief, palette) {
  if (relief === RELIEF.SUBIDA) return palette.up;
  if (relief === RELIEF.DESCIDA) return palette.down;
  return palette.flat;
}

export function renderGraphSvg(
  plan,
  {
    width = 620,
    selectedSegment = null,
    palette = CSS_CHART_PALETTE,
    interactive = true,
  } = {}
) {
  const safeWidth = Math.max(320, width);
  const height = plan.isLoop ? 360 : 240;
  const cx = safeWidth / 2;
  const cy = height / 2 + 8;
  const segs = plan.segments;
  const n = segs.length;

  const nodes = [];
  if (plan.isLoop) {
    const rx = Math.min(safeWidth * 0.34, 210);
    const ry = 108;
    for (let i = 0; i < n; i += 1) {
      const angle = -Math.PI / 2 + (2 * Math.PI * i) / n;
      nodes.push({
        id: `N${i}`,
        label: i === 0 ? 'Largada/Chegada' : `N${i}`,
        x: cx + rx * Math.cos(angle),
        y: cy + ry * Math.sin(angle),
        isStart: i === 0,
        isEnd: false,
      });
    }
  } else {
    const padX = 56;
    const span = safeWidth - padX * 2;
    for (let i = 0; i <= n; i += 1) {
      const t = n > 0 ? i / n : 0;
      const yOffset = i % 2 === 0 ? -18 : 18;
      nodes.push({
        id: `N${i}`,
        label: i === 0 ? 'Largada' : i === n ? 'Chegada' : `N${i}`,
        x: padX + t * span,
        y: cy + yOffset,
        isStart: i === 0,
        isEnd: i === n,
      });
    }
  }

  const markerId = interactive ? 'arrow-live' : 'arrow-export';
  const edgePaths = segs
    .map((seg, idx) => {
      const u = nodes[idx];
      const v = plan.isLoop ? nodes[(idx + 1) % n] : nodes[idx + 1];
      const color = colorForRelief(seg.relief, palette);
      const isSel = selectedSegment === seg.n;

      const dx = v.x - u.x;
      const dy = v.y - u.y;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len;
      const uy = dy / len;

      // Recua início/fim para não invadir o círculo dos nós
      const rNode = 17;
      const sx = u.x + ux * rNode;
      const sy = u.y + uy * rNode;
      const ex = v.x - ux * (rNode + 5);
      const ey = v.y - uy * (rNode + 5);

      // Curva para fora em circuitos ou leve arco em linha
      let ctrlX;
      let ctrlY;
      if (plan.isLoop) {
        const mx = (u.x + v.x) / 2;
        const my = (u.y + v.y) / 2;
        const outX = mx - cx;
        const outY = my - cy;
        const outLen = Math.hypot(outX, outY) || 1;
        ctrlX = mx + (outX / outLen) * 30;
        ctrlY = my + (outY / outLen) * 30;
      } else {
        const mx = (u.x + v.x) / 2;
        const my = (u.y + v.y) / 2;
        ctrlX = mx;
        ctrlY = my + (idx % 2 === 0 ? -24 : 24);
      }

      // Posição do rótulo no ponto médio da Bézier quadrática (t = 0.5)
      const lx = 0.25 * sx + 0.5 * ctrlX + 0.25 * ex;
      const ly = 0.25 * sy + 0.5 * ctrlY + 0.25 * ey;
      const sym = getReliefSymbolText(seg.relief);
      const badgeText = `T${seg.n} ${sym}`;
      const badgeW = 46;
      const badgeH = 22;

      return `
        <g
          class="${interactive ? 'graph-edge-hit' : ''}"
          ${interactive ? `data-seg="${seg.n}" tabindex="0" role="button" aria-pressed="${String(isSel)}" aria-label="Trecho ${seg.n}, ${seg.relief}, ${formatMeters(seg.dist)}, ${formatSignedPct(seg.inc, 1)}"` : ''}
        >
          <path
            d="M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${ctrlX.toFixed(1)} ${ctrlY.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}"
            fill="none"
            stroke="${color}"
            stroke-width="${isSel ? '4.5' : '2.75'}"
            stroke-linecap="round"
            stroke-opacity="${selectedSegment && !isSel ? '0.45' : '1'}"
            marker-end="url(#${markerId}-${seg.relief})"
          />
          <rect
            x="${(lx - badgeW / 2).toFixed(1)}"
            y="${(ly - badgeH / 2).toFixed(1)}"
            width="${badgeW}"
            height="${badgeH}"
            rx="11"
            fill="${isSel ? color : palette.bg}"
            stroke="${color}"
            stroke-width="${isSel ? '2' : '1.5'}"
          />
          <text
            x="${lx.toFixed(1)}"
            y="${(ly + 4).toFixed(1)}"
            text-anchor="middle"
            font-size="11"
            font-weight="700"
            fill="${isSel ? '#FFFFFF' : palette.text}"
          >${badgeText}</text>
        </g>
      `;
    })
    .join('');

  const nodeCircles = nodes
    .map((node) => {
      const r = node.isStart || node.isEnd ? 14 : 11;
      const fill = node.isStart ? palette.primary : node.isEnd ? palette.up : palette.bg;
      const stroke = node.isStart ? palette.primary : node.isEnd ? palette.up : palette.textMuted;
      const textFill = node.isStart || node.isEnd ? '#FFFFFF' : palette.text;
      const labelY = plan.isLoop && node.isStart ? node.y - 22 : node.y + 28;

      return `
        <g ${interactive ? 'style="filter: drop-shadow(0 2px 4px rgba(0,0,0,0.14));"' : ''}>
          <circle cx="${node.x.toFixed(1)}" cy="${node.y.toFixed(1)}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="2" />
          <text x="${node.x.toFixed(1)}" y="${(node.y + 4).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="700" fill="${textFill}">${node.id}</text>
          ${
            node.isStart || node.isEnd
              ? `<text x="${node.x.toFixed(1)}" y="${labelY.toFixed(1)}" text-anchor="middle" font-size="11" font-weight="700" fill="${palette.text}">${node.label}</text>`
              : ''
          }
        </g>
      `;
    })
    .join('');

  const defs = [RELIEF.SUBIDA, RELIEF.DESCIDA, RELIEF.PLANO]
    .map((r) => {
      const c = colorForRelief(r, palette);
      return `
        <marker id="${markerId}-${r}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="${c}" />
        </marker>
      `;
    })
    .join('');

  return {
    width: safeWidth,
    height,
    svg: `
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 ${safeWidth} ${height}"
        width="${safeWidth}"
        height="${height}"
        role="img"
        aria-label="Topologia em grafo direcionado dos trechos do percurso"
        style="font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; font-variant-numeric: tabular-nums;"
      >
        <defs>${defs}</defs>
        <rect x="0" y="0" width="${safeWidth}" height="${height}" fill="${palette.bg}" />
        <text x="16" y="22" font-size="12" font-weight="700" fill="${palette.text}">
          ${plan.isLoop ? 'Topologia em circuito fechado (sentido horário)' : 'Topologia direcionada do percurso'}
        </text>
        ${edgePaths}
        ${nodeCircles}
      </svg>
    `,
  };
}

export function mountGraphView(container, store) {
  container.innerHTML = `
    <div id="graph-svg-wrap" class="svg-chart-wrap"></div>
    <div id="graph-detail-banner" class="chart-detail-banner num" aria-live="polite"></div>
  `;

  const svgWrap = container.querySelector('#graph-svg-wrap');
  const detailBanner = container.querySelector('#graph-detail-banner');
  let graphWidth = 600;

  function render(state) {
    const { plan, selectedSegment } = state;
    if (!plan) return;

    const { svg } = renderGraphSvg(plan, {
      width: graphWidth,
      selectedSegment,
      palette: CSS_CHART_PALETTE,
      interactive: true,
    });
    svgWrap.innerHTML = svg;

    const active = plan.segments.find((s) => s.n === selectedSegment);
    if (active) {
      detailBanner.textContent = `Trecho ${active.n} (T${active.n}): Km ${formatKmRange(active.kmStart, active.kmEnd)} · ${active.relief} · ${formatMeters(active.dist)} · ${formatSignedPct(active.inc, 1)}`;
    } else {
      detailBanner.textContent =
        'Cada aresta T1…T' + plan.segments.length + ' segue a numeração do plano de ritmo. Clique ou foque uma aresta para selecionar.';
    }
  }

  const ro = new ResizeObserver((entries) => {
    const w = Math.floor(entries[0]?.contentRect?.width || 0);
    if (w >= 260 && Math.abs(w - graphWidth) > 16) {
      graphWidth = w;
      requestAnimationFrame(() => render(store.getState()));
    }
  });
  ro.observe(svgWrap);

  svgWrap.addEventListener('click', (e) => {
    const hit = e.target.closest('.graph-edge-hit');
    if (!hit) return;
    const segNum = Number(hit.dataset.seg);
    const cur = store.getState().selectedSegment;
    store.setState({ selectedSegment: cur === segNum ? null : segNum });
  });

  svgWrap.addEventListener('keydown', (e) => {
    const hit = e.target.closest('.graph-edge-hit');
    if (!hit) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      const segNum = Number(hit.dataset.seg);
      const cur = store.getState().selectedSegment;
      store.setState({ selectedSegment: cur === segNum ? null : segNum });
    }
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
