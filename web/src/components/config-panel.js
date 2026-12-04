import { mountPaceInput } from './pace-input.js';
import { mountRouteSource } from './route-source.js';
import { computePlan } from '../core/model.js';

export async function runCalculation(store, { focusResults = true, minDelayMs = 380 } = {}) {
  const { route, paceBaseSec, calculating } = store.getState();
  if (!route || !route.points || calculating) return;

  store.setState({ calculating: true, statusMessage: 'Calculando seu plano…' });

  const startedAt = Date.now();
  const plan = computePlan(route.points, paceBaseSec);

  const elapsed = Date.now() - startedAt;
  if (minDelayMs > elapsed) {
    await new Promise((resolve) => setTimeout(resolve, minDelayMs - elapsed));
  }

  store.setState({
    calculating: false,
    statusMessage: 'Plano pronto.',
    configCollapsed: true,
    plan,
    resultConfig: {
      paceBaseSec,
      routeId: route.id,
      routeLabel: route.label,
      routeShortLabel: route.shortLabel,
      isDemo: route.isDemo,
    },
    selectedSegment: null,
  });

  if (focusResults) {
    requestAnimationFrame(() => {
      const heading = document.getElementById('results-title');
      if (heading) {
        heading.focus({ preventScroll: true });
        heading.scrollIntoView({ block: 'start' });
      }
    });
  }
}

/**
 * Atualiza o pace base e recalcula o plano na hora quando já há um resultado ativo para a rota atual.
 */
export function recalculateLiveForPace(store, nextPaceSec) {
  const state = store.getState();
  const canLiveRecalc =
    Boolean(state.plan) &&
    Boolean(state.route?.points) &&
    state.resultConfig?.routeId === state.route.id &&
    !state.calculating &&
    !state.routeLoading;

  if (!canLiveRecalc) {
    store.setState({ paceBaseSec: nextPaceSec });
    return;
  }

  const plan = computePlan(state.route.points, nextPaceSec);
  const keepSelected =
    state.selectedSegment != null &&
    plan.segments.some((s) => s.n === state.selectedSegment)
      ? state.selectedSegment
      : null;

  store.setState({
    paceBaseSec: nextPaceSec,
    plan,
    resultConfig: {
      ...state.resultConfig,
      paceBaseSec: nextPaceSec,
    },
    statusMessage: 'Plano atualizado.',
    selectedSegment: keepSelected,
  });
}

const ARROW_RIGHT_SVG = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>`;

export function mountConfigPanel(container, store) {
  container.className = 'card';
  container.innerHTML = `
    <div class="config-header">
      <span class="section-eyebrow">Etapa 1</span>
      <h2 id="config-title">Configuração da corrida</h2>
    </div>
    <div class="config-grid">
      <div id="pace-input-slot"></div>
      <div id="route-source-slot"></div>
    </div>

    <div id="gpx-error-box" class="alert-error" role="alert" hidden>
      <p class="alert-error-title">Não foi possível usar este arquivo</p>
      <p>Envie um GPX com uma trilha e pontos com elevação.</p>
      <div class="alert-error-actions">
        <button type="button" id="retry-gpx-btn" class="btn-secondary">
          Escolher outro arquivo
        </button>
      </div>
      <details class="tech-details">
        <summary>Detalhes técnicos</summary>
        <div class="tech-details-body">
          <p id="gpx-error-reason"></p>
          <p style="margin-top: 0.4rem;">
            Estrutura esperada: <code>&lt;trk&gt;</code> › <code>&lt;trkseg&gt;</code> ›
            <code>&lt;trkpt lat="..." lon="..."&gt;</code> com <code>&lt;ele&gt;...&lt;/ele&gt;</code>.
          </p>
        </div>
      </details>
    </div>

    <details class="more-details" style="margin-top: 1rem;">
      <summary>Mais detalhes</summary>
      <div class="more-details-body">
        <p class="num"><strong>Limites permitidos:</strong> 02:00 a 15:59 min/km.</p>
        <p style="margin-top: 0.35rem;">
          <strong>Privacidade:</strong> processado 100% no seu navegador — o arquivo GPX não é enviado a nenhum servidor.
        </p>
      </div>
    </details>

    <div class="config-footer">
      <button
        type="button"
        id="calculate-cta-btn"
        class="btn-primary"
        aria-describedby="cta-helper-text"
      >
        <span>Confirmar pace e calcular</span>
        ${ARROW_RIGHT_SVG}
      </button>
      <div id="cta-progress-bar" class="cta-progress-bar" hidden></div>
      <p id="cta-helper-text" class="cta-helper" role="status" aria-live="polite"></p>
    </div>
  `;

  const paceSlot = container.querySelector('#pace-input-slot');
  const routeSlot = container.querySelector('#route-source-slot');
  const errorBox = container.querySelector('#gpx-error-box');
  const errorReasonEl = container.querySelector('#gpx-error-reason');
  const retryBtn = container.querySelector('#retry-gpx-btn');
  const ctaBtn = container.querySelector('#calculate-cta-btn');
  const progressBar = container.querySelector('#cta-progress-bar');
  const ctaHelper = container.querySelector('#cta-helper-text');

  mountPaceInput(paceSlot, store, {
    onCommit: (sec) => recalculateLiveForPace(store, sec),
  });
  const { openFilePicker } = mountRouteSource(routeSlot, store);

  retryBtn.addEventListener('click', () => {
    openFilePicker();
  });

  ctaBtn.addEventListener('click', () => {
    const state = store.getState();
    if (state.calculating) return;
    if (!state.route || state.routeLoading) {
      const routeFieldset = document.getElementById('route-fieldset');
      const firstRadio = document.getElementById('radio-upload');
      if (firstRadio) {
        firstRadio.focus();
      } else if (routeFieldset) {
        routeFieldset.focus();
      }
      return;
    }
    runCalculation(store, { focusResults: true });
  });

  function render(state) {
    if (state.gpxError) {
      errorBox.hidden = false;
      const prefix = state.gpxError.fileName ? `Arquivo "${state.gpxError.fileName}": ` : '';
      errorReasonEl.textContent = `${prefix}${state.gpxError.detail}`;
    } else {
      errorBox.hidden = true;
    }

    const hasRoute = Boolean(state.route && !state.routeLoading);
    if (state.calculating) {
      ctaBtn.classList.add('is-loading');
      ctaBtn.removeAttribute('aria-disabled');
      ctaBtn.innerHTML = `<span class="spinner" aria-hidden="true"></span><span>Calculando…</span>`;
      progressBar.hidden = false;
      ctaHelper.textContent = state.statusMessage || 'Calculando seu plano…';
    } else if (!hasRoute) {
      ctaBtn.classList.remove('is-loading');
      ctaBtn.setAttribute('aria-disabled', 'true');
      ctaBtn.innerHTML = `<span>Confirmar pace e calcular</span>${ARROW_RIGHT_SVG}`;
      progressBar.hidden = true;
      ctaHelper.textContent = state.routeLoading
        ? 'Carregando pontos da rota…'
        : 'Escolha uma rota: envie seu GPX ou use o exemplo da Corrida Viveza.';
    } else {
      ctaBtn.classList.remove('is-loading');
      ctaBtn.removeAttribute('aria-disabled');
      ctaBtn.innerHTML = `<span>Confirmar pace e calcular</span>${ARROW_RIGHT_SVG}`;
      progressBar.hidden = true;
      ctaHelper.textContent = state.statusMessage || '';
    }
  }

  let prevKey = '';
  store.subscribe((state) => {
    const key = `${Boolean(state.route)}|${state.routeLoading}|${state.calculating}|${state.statusMessage}|${state.gpxError?.code}|${state.gpxError?.fileName}`;
    if (key !== prevKey) {
      prevKey = key;
      render(state);
    }
  });

  render(store.getState());

  return { openFilePicker };
}
