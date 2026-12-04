import {
  formatDuration,
  formatMeters,
  formatPace,
  formatSignedPct,
} from '../core/format.js';
import { runCalculation } from './config-panel.js';
import { renderReliefSvg } from './relief-icon.js';
import { RELIEF } from '../core/model.js';

const RULER_SVG = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.41 2.41 0 0 1 0-3.4l2.6-2.6a2.41 2.41 0 0 1 3.4 0Z"/><path d="m14.5 12.5 2-2M11.5 9.5l2-2M8.5 6.5l2-2M17.5 15.5l2-2"/></svg>`;
const ALERT_SVG = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`;

function animateCount(visEl, targetVal, formatter, skipAnimation = false) {
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (
    skipAnimation ||
    reduced ||
    document.visibilityState !== 'visible' ||
    !Number.isFinite(targetVal)
  ) {
    visEl.textContent = formatter(targetVal);
    return null;
  }

  const duration = 500;
  const start = performance.now();
  let rafId = null;

  function tick(now) {
    const t = Math.min(1, (now - start) / duration);
    const eased = 1 - (1 - t) ** 3;
    visEl.textContent = formatter(targetVal * eased);
    if (t < 1) {
      rafId = requestAnimationFrame(tick);
    } else {
      visEl.textContent = formatter(targetVal);
    }
  }

  rafId = requestAnimationFrame(tick);
  return () => {
    if (rafId !== null) cancelAnimationFrame(rafId);
    visEl.textContent = formatter(targetVal);
  };
}

export function mountResultsSummary(container, store) {
  container.innerHTML = `
    <div id="stale-banner" class="stale-banner" role="status" hidden>
      <div class="stale-banner-msg">
        ${ALERT_SVG}
        <span id="stale-banner-text"></span>
      </div>
      <button type="button" id="stale-recalc-btn" class="btn-recalc">Recalcular</button>
    </div>

    <div class="card">
      <div class="results-header">
        <div>
          <span class="section-eyebrow">Etapa 2</span>
          <h2 id="results-title" tabindex="-1">Seu plano de ritmo</h2>
        </div>
        <span id="result-route-badge" class="route-badge"></span>
      </div>

      <div class="hero-banner">
        <div class="hero-metrics-pair">
          <div class="hero-metric-col">
            <div class="hero-metric-label">Tempo previsto</div>
            <div class="hero-metric-value num">
              <span id="hero-total-time-sr" class="sr-only"></span>
              <span id="hero-total-time-vis" aria-hidden="true"></span>
            </div>
          </div>
          <div class="hero-metric-col">
            <div class="hero-metric-label">Pace médio estimado</div>
            <div class="hero-metric-value num">
              <span id="hero-avg-pace-sr" class="sr-only"></span>
              <span id="hero-avg-pace-vis" aria-hidden="true"></span>
            </div>
          </div>
        </div>

        <div class="hero-chip-row">
          <span class="hero-input-pill num">
            Pace base (entrada): <strong id="recap-pace-base"></strong>
          </span>
          <span class="hero-input-pill">
            Rota: <strong id="recap-route-name"></strong>
          </span>
        </div>
      </div>

      <div class="secondary-metrics">
        <div class="stat-box">
          <div class="stat-label">${RULER_SVG}<span>Distância</span></div>
          <div id="stat-dist" class="stat-value num"></div>
        </div>
        <div class="stat-box">
          <div class="stat-label">${renderReliefSvg(RELIEF.SUBIDA, 13)}<span>Subida acumulada</span></div>
          <div id="stat-up" class="stat-value num"></div>
        </div>
        <div class="stat-box">
          <div class="stat-label">${renderReliefSvg(RELIEF.DESCIDA, 13)}<span>Descida acumulada</span></div>
          <div id="stat-down" class="stat-value num"></div>
        </div>
      </div>

      <details class="more-details" style="margin-top: 0.85rem;">
        <summary>Mais detalhes sobre o cálculo</summary>
        <div class="more-details-body">
          <p id="recap-explanation"></p>
        </div>
      </details>
    </div>

    <div id="mobile-sticky-recalc" class="mobile-sticky-recalc" aria-live="polite">
      <span id="mobile-stale-text" style="font-size: 0.85rem; font-weight: 600;">Configuração alterada</span>
      <button type="button" id="mobile-recalc-btn" class="btn-recalc">Recalcular</button>
    </div>
  `;

  const staleBanner = container.querySelector('#stale-banner');
  const staleText = container.querySelector('#stale-banner-text');
  const staleBtn = container.querySelector('#stale-recalc-btn');
  const mobileSticky = container.querySelector('#mobile-sticky-recalc');
  const mobileRecalcBtn = container.querySelector('#mobile-recalc-btn');

  const routeBadge = container.querySelector('#result-route-badge');
  const heroTimeSr = container.querySelector('#hero-total-time-sr');
  const heroTimeVis = container.querySelector('#hero-total-time-vis');
  const heroPaceSr = container.querySelector('#hero-avg-pace-sr');
  const heroPaceVis = container.querySelector('#hero-avg-pace-vis');
  const statDist = container.querySelector('#stat-dist');
  const statUp = container.querySelector('#stat-up');
  const statDown = container.querySelector('#stat-down');
  const recapBase = container.querySelector('#recap-pace-base');
  const recapRoute = container.querySelector('#recap-route-name');
  const recapExp = container.querySelector('#recap-explanation');

  let lastAnimatedPlan = null;
  let isFirstDemoRender =
    new URLSearchParams(window.location.search).get('demo') === 'viveza';
  let cancelTimeAnim = null;
  let cancelPaceAnim = null;

  function handleRecalcClick() {
    const state = store.getState();
    if (state.route && !state.routeLoading) {
      runCalculation(store, { focusResults: true });
    } else {
      const radioUpload = document.getElementById('radio-upload');
      if (radioUpload) radioUpload.focus();
    }
  }

  staleBtn.addEventListener('click', handleRecalcClick);
  mobileRecalcBtn.addEventListener('click', handleRecalcClick);

  function render(state) {
    const { plan, resultConfig } = state;
    if (!plan || !resultConfig) return;

    const totalTimeStr = formatDuration(plan.totals.timeSec);
    const avgPaceStr = `${formatPace(plan.totals.avgPaceSec)} min/km`;
    const basePaceStr = `${formatPace(resultConfig.paceBaseSec)} min/km`;
    const totalAdjustStr = formatSignedPct(plan.totals.adjustPct, 1);

    routeBadge.textContent = resultConfig.routeLabel;
    heroTimeSr.textContent = totalTimeStr;
    heroPaceSr.textContent = avgPaceStr;

    if (plan !== lastAnimatedPlan) {
      lastAnimatedPlan = plan;
      const skip = isFirstDemoRender;
      isFirstDemoRender = false;
      if (cancelTimeAnim) cancelTimeAnim();
      if (cancelPaceAnim) cancelPaceAnim();
      cancelTimeAnim = animateCount(heroTimeVis, plan.totals.timeSec, formatDuration, skip);
      cancelPaceAnim = animateCount(
        heroPaceVis,
        plan.totals.avgPaceSec,
        (v) => `${formatPace(v)} min/km`,
        skip
      );
    }

    statDist.textContent = formatMeters(plan.totals.dist);
    statUp.textContent = formatMeters(plan.totals.up);
    statDown.textContent = formatMeters(plan.totals.down);
    recapBase.textContent = basePaceStr;
    recapRoute.textContent = resultConfig.routeLabel;

    if (plan.totals.adjustPct > 0.05) {
      recapExp.textContent = `A média ficou em ${avgPaceStr} (${totalAdjustStr} sobre o pace base) porque subidas e o aquecimento pedem mais tempo por km; descidas e a progressão devolvem parte dele.`;
    } else if (plan.totals.adjustPct < -0.05) {
      recapExp.textContent = `A média ficou em ${avgPaceStr} (${totalAdjustStr} sobre o pace base) porque as descidas e a progressão nos trechos planos compensaram o aquecimento inicial.`;
    } else {
      recapExp.textContent = `A média ficou em ${avgPaceStr} (${totalAdjustStr} sobre o pace base), equilibrando os trechos de subida, descida e plano.`;
    }

    const paceChanged = resultConfig.paceBaseSec !== state.paceBaseSec;
    const routeChanged = !state.route || resultConfig.routeId !== state.route.id;
    const isStale = paceChanged || routeChanged || Boolean(state.gpxError);

    if (isStale) {
      const baseShort = formatPace(resultConfig.paceBaseSec);
      const hasValidRoute = Boolean(state.route && !state.routeLoading);
      staleText.textContent = hasValidRoute
        ? `Este resultado é da configuração anterior (${baseShort} · ${resultConfig.routeShortLabel}).`
        : `Este resultado é da configuração anterior (${baseShort} · ${resultConfig.routeShortLabel}). Escolha uma rota válida para atualizar.`;
      staleBtn.textContent = hasValidRoute ? 'Recalcular' : 'Escolher rota';
      mobileRecalcBtn.textContent = hasValidRoute ? 'Recalcular' : 'Escolher rota';
      staleBanner.hidden = false;
      mobileSticky.classList.add('is-visible');
    } else {
      staleBanner.hidden = true;
      mobileSticky.classList.remove('is-visible');
    }
  }

  let prevKey = '';
  store.subscribe((state) => {
    const key = `${state.plan ? state.resultConfig?.routeId : 'none'}|${state.resultConfig?.paceBaseSec}|${state.paceBaseSec}|${state.route?.id}|${state.routeLoading}|${Boolean(state.gpxError)}`;
    if (key !== prevKey) {
      prevKey = key;
      render(state);
    }
  });

  render(store.getState());
}
