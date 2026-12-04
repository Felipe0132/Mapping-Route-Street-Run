import { RELIEF } from '../core/model.js';
import {
  formatKmRange,
  formatPace,
  formatPct,
  formatSignedPct,
} from '../core/format.js';
import { renderReliefSvg } from './relief-icon.js';

export const CSS_CHART_PALETTE = {
  bg: 'var(--surface)',
  text: 'var(--text)',
  textMuted: 'var(--text-muted)',
  grid: 'var(--grid-line)',
  border: 'var(--border)',
  up: 'var(--relief-up)',
  down: 'var(--relief-down)',
  flat: 'var(--relief-flat)',
  elevFill: 'var(--elev-fill)',
  elevStroke: 'var(--elev-stroke)',
  primary: 'var(--primary)',
};

export const EXPORT_CHART_PALETTE = {
  bg: '#FFFFFF',
  text: '#24312B',
  textMuted: '#4F5E57',
  grid: '#E0E7E3',
  border: '#D5DED9',
  up: '#B42318',
  down: '#1D7A46',
  flat: '#2563A8',
  elevFill: 'rgba(11, 112, 79, 0.16)',
  elevStroke: '#0B704F',
  primary: '#0B704F',
};

function colorForRelief(relief, palette) {
  if (relief === RELIEF.SUBIDA) return palette.up;
  if (relief === RELIEF.DESCIDA) return palette.down;
  return palette.flat;
}

function chooseKmStep(totalKm) {
  if (totalKm <= 3) return 0.5;
  if (totalKm <= 10) return 1;
  if (totalKm <= 25) return 2.5;
  return 5;
}

export function renderPaceElevationSvg(
  plan,
  paceBaseSec,
  {
    width = 640,
    selectedSegment = null,
    palette = CSS_CHART_PALETTE,
    interactive = true,
  } = {}
) {
  const safeWidth = Math.max(320, width);
  const padL = 52;
  const padR = 18;
  const plotW = safeWidth - padL - padR;

  const topY = 26;
  const topH = 148;
  const gapH = 30;
  const botY = topY + topH + gapH;
  const botH = 112;
  const totalH = botY + botH + 34;

  const totalKm = Math.max(0.1, plan.totals.dist / 1000.0);
  const xOf = (km) => padL + (km / totalKm) * plotW;

  // Escala do gráfico de pace em % do pace base
  const pctValues = plan.segments.map((s) => s.factor * 100);
  const minPctRaw = Math.min(90, ...pctValues);
  const maxPctRaw = Math.max(115, ...pctValues);
  const minPct = Math.floor(minPctRaw / 10) * 10 - 5;
  const maxPct = Math.ceil(maxPctRaw / 10) * 10 + 5;
  const yPctOf = (pct) => topY + topH - ((pct - minPct) / (maxPct - minPct)) * topH;

  // Escala de altitude
  const elevs = plan.profile.map((p) => p.elev);
  const minElevRaw = Math.min(...elevs);
  const maxElevRaw = Math.max(...elevs);
  const elevPad = Math.max(5, (maxElevRaw - minElevRaw) * 0.12);
  const minElev = Math.floor(minElevRaw - elevPad);
  const maxElev = Math.ceil(maxElevRaw + elevPad);
  const elevSpan = Math.max(1, maxElev - minElev);
  const yElevOf = (elev) => botY + botH - ((elev - minElev) / elevSpan) * botH;

  // Ticks horizontais de distância
  const kmStep = chooseKmStep(totalKm);
  const kmTicks = [];
  for (let k = 0; k <= totalKm + 0.001; k += kmStep) {
    kmTicks.push(Number(k.toFixed(2)));
  }

  // Ticks verticais de % pace
  const pctStep = maxPct - minPct > 60 ? 20 : 10;
  const pctTicks = [];
  for (let p = Math.ceil(minPct / 10) * 10; p <= maxPct; p += pctStep) {
    pctTicks.push(p);
  }

  // Ticks verticais de altitude
  const elevTicks = [
    Math.round(minElev),
    Math.round(minElev + elevSpan / 2),
    Math.round(maxElev),
  ];

  const y100 = yPctOf(100);
  const yBaseElev = botY + botH;

  // Degraus e faixas de pace
  let stepLinePath = '';
  const segmentBands = plan.segments
    .map((seg, idx) => {
      const x1 = xOf(seg.kmStart);
      const x2 = xOf(seg.kmEnd);
      const y = yPctOf(seg.factor * 100);
      const color = colorForRelief(seg.relief, palette);
      const isSel = selectedSegment === seg.n;
      const bandTop = Math.min(y, y100);
      const bandH = Math.max(2, Math.abs(y100 - y));

      stepLinePath += idx === 0 ? `M ${x1.toFixed(1)} ${y.toFixed(1)}` : ` L ${x1.toFixed(1)} ${y.toFixed(1)}`;
      stepLinePath += ` L ${x2.toFixed(1)} ${y.toFixed(1)}`;

      return `
        <rect
          x="${x1.toFixed(1)}"
          y="${bandTop.toFixed(1)}"
          width="${Math.max(1, x2 - x1).toFixed(1)}"
          height="${bandH.toFixed(1)}"
          rx="3"
          fill="${color}"
          fill-opacity="${isSel ? '0.42' : '0.24'}"
        />
        <line
          x1="${x1.toFixed(1)}"
          y1="${y.toFixed(1)}"
          x2="${x2.toFixed(1)}"
          y2="${y.toFixed(1)}"
          stroke="${color}"
          stroke-width="${isSel ? '4' : '2.8'}"
          stroke-linecap="round"
        />
      `;
    })
    .join('');

  // Perfil altimétrico (decimação leve para SVG rápido se houver muitos pontos)
  const pts = plan.profile;
  const stride = pts.length > 400 ? Math.ceil(pts.length / 400) : 1;
  const sampled = [];
  for (let i = 0; i < pts.length; i += stride) {
    sampled.push(pts[i]);
  }
  if (sampled[sampled.length - 1] !== pts[pts.length - 1]) {
    sampled.push(pts[pts.length - 1]);
  }

  const elevLine = sampled
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${xOf(p.km).toFixed(1)} ${yElevOf(p.elev).toFixed(1)}`)
    .join(' ');
  const elevArea = `${elevLine} L ${xOf(sampled[sampled.length - 1].km).toFixed(1)} ${yBaseElev.toFixed(1)} L ${xOf(0).toFixed(1)} ${yBaseElev.toFixed(1)} Z`;

  // Áreas clicáveis/focáveis por segmento cobrindo ambos os gráficos
  const hitAreas = interactive
    ? plan.segments
        .map((seg) => {
          const x1 = xOf(seg.kmStart);
          const x2 = xOf(seg.kmEnd);
          const isSel = selectedSegment === seg.n;
          const pctStr = formatPct(seg.factor * 100, 1);
          const paceStr = formatPace(seg.paceSec);
          const label = `Trecho ${seg.n}, Km ${formatKmRange(seg.kmStart, seg.kmEnd)}, ${seg.relief}, ${pctStr} do pace base, ${paceStr} min/km`;
          return `
            <rect
              class="chart-hit-rect"
              data-seg="${seg.n}"
              x="${x1.toFixed(1)}"
              y="${topY}"
              width="${Math.max(4, x2 - x1).toFixed(1)}"
              height="${botY + botH - topY}"
              fill="${isSel ? palette.primary : 'transparent'}"
              fill-opacity="${isSel ? '0.07' : '0'}"
              stroke="${isSel ? palette.primary : 'none'}"
              stroke-width="${isSel ? '1.5' : '0'}"
              stroke-dasharray="${isSel ? '4 2' : 'none'}"
              tabindex="0"
              role="button"
              aria-pressed="${String(isSel)}"
              aria-label="${label}"
            />
          `;
        })
        .join('')
    : '';

  const basePaceStr = formatPace(paceBaseSec);
  const gradId = interactive ? 'elev-grad-live' : 'elev-grad-export';

  return {
    width: safeWidth,
    height: totalH,
    svg: `
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 ${safeWidth} ${totalH}"
        width="${safeWidth}"
        height="${totalH}"
        role="img"
        aria-label="Gráfico de pace em percentual do pace base e perfil de altimetria por quilômetro"
        style="font-family: 'Inter Variable', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; font-variant-numeric: tabular-nums;"
      >
        <defs>
          <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${palette.elevStroke}" stop-opacity="0.35" />
            <stop offset="100%" stop-color="${palette.elevStroke}" stop-opacity="0.02" />
          </linearGradient>
        </defs>
        <rect x="0" y="0" width="${safeWidth}" height="${totalH}" fill="${palette.bg}" />

        <text x="${padL}" y="16" font-size="12" font-weight="700" fill="${palette.text}">
          Pace recomendado (% do pace base)
        </text>

        ${pctTicks
          .map((p) => {
            const y = yPctOf(p);
            return `
              <line x1="${padL}" y1="${y.toFixed(1)}" x2="${padL + plotW}" y2="${y.toFixed(1)}" stroke="${palette.grid}" stroke-width="1" stroke-dasharray="3 3" />
              <text x="${padL - 6}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="11" fill="${palette.textMuted}">${p}%</text>
            `;
          })
          .join('')}

        ${kmTicks
          .map((k) => {
            const x = xOf(k);
            return `
              <line x1="${x.toFixed(1)}" y1="${topY}" x2="${x.toFixed(1)}" y2="${topY + topH}" stroke="${palette.grid}" stroke-width="1" stroke-dasharray="3 3" />
              <line x1="${x.toFixed(1)}" y1="${botY}" x2="${x.toFixed(1)}" y2="${botY + botH}" stroke="${palette.grid}" stroke-width="1" stroke-dasharray="3 3" />
              <text x="${x.toFixed(1)}" y="${botY + botH + 18}" text-anchor="middle" font-size="11" fill="${palette.textMuted}">${String(k).replace('.', ',')} km</text>
            `;
          })
          .join('')}

        <line
          x1="${padL}"
          y1="${y100.toFixed(1)}"
          x2="${padL + plotW}"
          y2="${y100.toFixed(1)}"
          stroke="${palette.textMuted}"
          stroke-width="1.5"
          stroke-dasharray="5 4"
        />
        <text
          x="${padL + plotW - 6}"
          y="${(y100 - 6).toFixed(1)}"
          text-anchor="end"
          font-size="11"
          font-weight="700"
          fill="${palette.text}"
          stroke="${palette.bg}"
          stroke-width="3.5"
          paint-order="stroke"
        >100% = pace base (${basePaceStr})</text>

        ${segmentBands}
        <path d="${stepLinePath}" fill="none" stroke="${palette.text}" stroke-width="1" stroke-opacity="0.35" />

        <text x="${padL}" y="${botY - 8}" font-size="12" font-weight="700" fill="${palette.text}">
          Perfil de altitude (m)
        </text>

        ${elevTicks
          .map((e) => {
            const y = yElevOf(e);
            return `
              <line x1="${padL}" y1="${y.toFixed(1)}" x2="${padL + plotW}" y2="${y.toFixed(1)}" stroke="${palette.grid}" stroke-width="1" stroke-dasharray="3 3" />
              <text x="${padL - 6}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="11" fill="${palette.textMuted}">${e} m</text>
            `;
          })
          .join('')}

        <path d="${elevArea}" fill="url(#${gradId})" />
        <path d="${elevLine}" fill="none" stroke="${palette.elevStroke}" stroke-width="2" />

        <rect x="${padL}" y="${topY}" width="${plotW}" height="${topH}" fill="none" stroke="${palette.border}" stroke-width="1" />
        <rect x="${padL}" y="${botY}" width="${plotW}" height="${botH}" fill="none" stroke="${palette.border}" stroke-width="1" />

        ${hitAreas}
      </svg>
    `,
  };
}

export function mountPaceElevationChart(container, store) {
  container.innerHTML = `
    <div id="pace-elev-svg-wrap" class="svg-chart-wrap"></div>
    <p class="chart-legend-note">
      Acima de 100% = mais tempo por km · Abaixo de 100% = ritmo mais rápido que o pace base.
    </p>
    <div id="chart-detail-banner" class="chart-detail-banner num" aria-live="polite"></div>
  `;

  const svgWrap = container.querySelector('#pace-elev-svg-wrap');
  const detailBanner = container.querySelector('#chart-detail-banner');
  let chartWidth = 640;

  function updateDetailBanner(plan, segNum) {
    const seg = plan.segments.find((s) => s.n === segNum);
    if (!seg) {
      detailBanner.textContent =
        'Toque, passe o cursor ou foque em um trecho no gráfico para comparar o pace percentual com a altimetria.';
      return;
    }
    const pctStr = formatPct(seg.factor * 100, 1);
    const paceStr = formatPace(seg.paceSec);
    const reason =
      seg.factor > 1.005
        ? `mais tempo por km (${formatSignedPct(seg.adjustPct, 1)})`
        : seg.factor < 0.995
          ? `ritmo mais rápido (${formatSignedPct(seg.adjustPct, 1)})`
          : 'ritmo próximo ao pace base';

    detailBanner.innerHTML = `
      <strong>Trecho ${seg.n}</strong> · Km ${formatKmRange(seg.kmStart, seg.kmEnd)} ·
      ${renderReliefSvg(seg.relief, 14)} <strong>${seg.relief}</strong> ·
      <strong>${pctStr}</strong> do pace base (<strong>${paceStr} min/km</strong>) — ${reason}.
    `;
  }

  function render(state) {
    const { plan, resultConfig, selectedSegment } = state;
    if (!plan || !resultConfig) return;

    const { svg } = renderPaceElevationSvg(plan, resultConfig.paceBaseSec, {
      width: chartWidth,
      selectedSegment,
      palette: CSS_CHART_PALETTE,
      interactive: true,
    });
    svgWrap.innerHTML = svg;
    updateDetailBanner(plan, selectedSegment);
  }

  const ro = new ResizeObserver((entries) => {
    const w = Math.floor(entries[0]?.contentRect?.width || 0);
    if (w >= 260 && Math.abs(w - chartWidth) > 16) {
      chartWidth = w;
      requestAnimationFrame(() => render(store.getState()));
    }
  });
  ro.observe(svgWrap);

  svgWrap.addEventListener('click', (e) => {
    const rect = e.target.closest('.chart-hit-rect');
    if (!rect) return;
    const segNum = Number(rect.dataset.seg);
    const cur = store.getState().selectedSegment;
    store.setState({ selectedSegment: cur === segNum ? null : segNum });
  });

  svgWrap.addEventListener('keydown', (e) => {
    const rect = e.target.closest('.chart-hit-rect');
    if (!rect) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      const segNum = Number(rect.dataset.seg);
      const cur = store.getState().selectedSegment;
      store.setState({ selectedSegment: cur === segNum ? null : segNum });
    }
  });

  svgWrap.addEventListener('mouseover', (e) => {
    const rect = e.target.closest('.chart-hit-rect');
    if (!rect) return;
    const { plan } = store.getState();
    if (plan) updateDetailBanner(plan, Number(rect.dataset.seg));
  });

  svgWrap.addEventListener('focusin', (e) => {
    const rect = e.target.closest('.chart-hit-rect');
    if (!rect) return;
    const { plan } = store.getState();
    if (plan) updateDetailBanner(plan, Number(rect.dataset.seg));
  });

  svgWrap.addEventListener('mouseleave', () => {
    const { plan, selectedSegment } = store.getState();
    if (plan) updateDetailBanner(plan, selectedSegment);
  });

  let prevPlan = null;
  let prevSel = undefined;
  let prevBase = null;
  store.subscribe((state) => {
    if (!state.plan || !state.resultConfig) return;
    if (
      state.plan !== prevPlan ||
      state.selectedSegment !== prevSel ||
      state.resultConfig.paceBaseSec !== prevBase
    ) {
      prevPlan = state.plan;
      prevSel = state.selectedSegment;
      prevBase = state.resultConfig.paceBaseSec;
      render(state);
    }
  });

  render(store.getState());
}
