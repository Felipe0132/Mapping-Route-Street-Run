import { loadVivezaRoute } from './route-source.js';

const REFRESH_SVG = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>`;

function revealConfig(store, focusSelector) {
  store.setState({ configCollapsed: false });
  requestAnimationFrame(() => {
    const configEl = document.getElementById('config-panel');
    if (configEl) configEl.scrollIntoView({ block: 'start' });
    const target = focusSelector ? document.querySelector(focusSelector) : null;
    if (target) target.focus({ preventScroll: true });
  });
}

export function mountRetryPrompt(container, store, { openFilePicker } = {}) {
  container.className = 'card retry-card';
  container.innerHTML = `
    <div class="retry-icon" aria-hidden="true">${REFRESH_SVG}</div>
    <div class="retry-body">
      <h2 id="retry-title">Quer tentar novamente?</h2>
      <p class="retry-text">Ajuste o pace base ou use outra rota para gerar um novo plano.</p>
      <div class="retry-actions">
        <button type="button" id="retry-adjust-btn" class="btn-recalc">Ajustar pace ou rota</button>
        <button type="button" id="retry-upload-btn" class="btn-secondary">Enviar outro GPX</button>
        <button type="button" id="retry-viveza-btn" class="btn-link" hidden>Usar exemplo da Corrida Viveza</button>
      </div>
    </div>
  `;

  const adjustBtn = container.querySelector('#retry-adjust-btn');
  const uploadBtn = container.querySelector('#retry-upload-btn');
  const vivezaBtn = container.querySelector('#retry-viveza-btn');

  adjustBtn.addEventListener('click', () => {
    revealConfig(store, '#pace-min-input');
  });

  uploadBtn.addEventListener('click', () => {
    const state = store.getState();
    const keepUploaded = state.route && !state.route.isDemo ? state.route : null;
    store.setState({
      configCollapsed: false,
      routeMode: 'upload',
      route: keepUploaded,
      gpxError: null,
    });
    // Abre o seletor de forma síncrona (gesto do usuário)
    if (openFilePicker) openFilePicker();
    requestAnimationFrame(() => {
      const configEl = document.getElementById('config-panel');
      if (configEl) configEl.scrollIntoView({ block: 'start' });
    });
  });

  vivezaBtn.addEventListener('click', () => {
    revealConfig(store, '#calculate-cta-btn');
    loadVivezaRoute(store);
  });

  function render(state) {
    const isViveza = state.route?.id === 'viveza';
    vivezaBtn.hidden = isViveza;
  }

  let prevRouteId;
  store.subscribe((state) => {
    if (state.route?.id !== prevRouteId) {
      prevRouteId = state.route?.id;
      render(state);
    }
  });

  render(store.getState());
}
