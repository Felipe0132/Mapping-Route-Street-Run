import { renderHowItWorks } from './how-it-works.js';

const LOGO_SVG = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 17l5-5 4 3 5-7 4 4"/><circle cx="17" cy="8" r="1.5" fill="currentColor" stroke="none"/></svg>`;
const SUN_SVG = `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>`;
const MOON_SVG = `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`;

export function applyTheme(theme) {
  const safeTheme = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.dataset.theme = safeTheme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', safeTheme === 'dark' ? '#151A18' : '#0B704F');
  }
  try {
    localStorage.setItem('pace-theme', safeTheme);
  } catch {
    // Ignora indisponibilidade de storage
  }
  return safeTheme;
}

export function mountHeader(container, store, initialTheme) {
  let currentTheme = applyTheme(initialTheme);

  container.className = 'site-header';
  container.innerHTML = `
    <div class="header-top">
      <div class="header-brand">
        <span class="brand-logo" aria-hidden="true">${LOGO_SVG}</span>
        <div>
          <h1>Recomendador de Pace</h1>
          <p class="header-subtitle">Seu plano de ritmo, ajustado ao relevo da rota</p>
        </div>
      </div>
      <div class="header-actions">
        <button type="button" id="theme-toggle-btn" class="theme-toggle"></button>
      </div>
    </div>

    <div class="header-secondary">
      <ol id="header-progress" class="progress-stepper" aria-label="Progresso"></ol>
      ${renderHowItWorks()}
      <a
        class="feedback-link"
        href="https://forms.gle/PtV5PbgrqhwXLBzz9"
        target="_blank"
        rel="noopener"
      >
        Avalie o recomendador<span class="sr-only"> (abre em nova aba)</span>
      </a>
    </div>
  `;

  const toggleBtn = container.querySelector('#theme-toggle-btn');
  const progressEl = container.querySelector('#header-progress');

  function syncButton() {
    const isDark = currentTheme === 'dark';
    toggleBtn.setAttribute('aria-pressed', String(isDark));
    toggleBtn.setAttribute(
      'aria-label',
      isDark ? 'Ativar tema claro' : 'Ativar tema escuro'
    );
    toggleBtn.innerHTML = isDark ? SUN_SVG : MOON_SVG;
  }

  function syncProgress(hasPlan) {
    const steps = [
      { n: 1, label: 'Configurar', done: hasPlan, current: !hasPlan },
      { n: 2, label: 'Plano', done: hasPlan, current: hasPlan },
      { n: 3, label: 'Explorar', done: hasPlan, current: false },
    ];
    progressEl.innerHTML = steps
      .map((s) => {
        const cls = s.current ? 'is-current' : s.done ? 'is-done' : '';
        const dot = s.done ? '✓' : String(s.n);
        const currentAttr = s.current ? ' aria-current="step"' : '';
        return `<li class="progress-step ${cls}"${currentAttr}><span class="progress-step-dot" aria-hidden="true">${dot}</span><span>${s.n} ${s.label}</span></li>`;
      })
      .join('');
  }

  syncButton();
  syncProgress(Boolean(store.getState().plan));

  let prevHasPlan = Boolean(store.getState().plan);
  store.subscribe((state) => {
    const hasPlan = Boolean(state.plan);
    if (hasPlan !== prevHasPlan) {
      prevHasPlan = hasPlan;
      syncProgress(hasPlan);
    }
  });

  toggleBtn.addEventListener('click', () => {
    currentTheme = applyTheme(currentTheme === 'dark' ? 'light' : 'dark');
    syncButton();
  });

  function syncScroll() {
    container.classList.toggle('is-scrolled', window.scrollY > 8);
  }
  window.addEventListener('scroll', syncScroll, { passive: true });
  syncScroll();
}
