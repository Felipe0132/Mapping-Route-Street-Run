import '@fontsource-variable/inter';
import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';

import { createStore } from './state.js';
import { mountHeader } from './components/header.js';
import { mountConfigPanel, runCalculation } from './components/config-panel.js';
import { loadVivezaRoute } from './components/route-source.js';
import { mountResultsSummary } from './components/results-summary.js';
import { mountSegmentsPlan } from './components/segments-plan.js';
import { mountExplore } from './components/explore.js';
import { mountRetryPrompt } from './components/retry-prompt.js';

function resolveInitialTheme(params) {
  const paramTheme = params.get('theme');
  if (paramTheme === 'dark' || paramTheme === 'light') {
    return paramTheme;
  }
  try {
    const saved = localStorage.getItem('pace-theme');
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // Ignora falha de leitura de localStorage
  }
  if (window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

const params = new URLSearchParams(window.location.search);
const initialTheme = resolveInitialTheme(params);

const store = createStore({
  paceBaseSec: 330,
  routeMode: null,
  routeLoading: false,
  route: null,
  gpxError: null,
  calculating: false,
  statusMessage: '',
  plan: null,
  resultConfig: null,
  selectedSegment: null,
  activeTab: 'pace-elev',
  configCollapsed: false,
});

const headerEl = document.getElementById('app-header');
const configEl = document.getElementById('config-panel');
const resultsSectionEl = document.getElementById('results-section');
const resultsSummaryEl = document.getElementById('results-summary');
const segmentsPlanEl = document.getElementById('segments-plan');
const exploreSectionEl = document.getElementById('explore-section');
const retrySectionEl = document.getElementById('retry-section');

mountHeader(headerEl, store, initialTheme);
const { openFilePicker } = mountConfigPanel(configEl, store);
mountResultsSummary(resultsSummaryEl, store);
mountSegmentsPlan(segmentsPlanEl, store);
mountExplore(exploreSectionEl, store);
mountRetryPrompt(retrySectionEl, store, { openFilePicker });

let wasPlanReady = false;
let prevConfigHidden = false;
store.subscribe((state) => {
  const hasPlan = Boolean(state.plan);
  if (hasPlan !== wasPlanReady) {
    wasPlanReady = hasPlan;
    resultsSectionEl.hidden = !hasPlan;
    exploreSectionEl.hidden = !hasPlan;
    if (hasPlan) {
      resultsSectionEl.classList.add('reveal');
      exploreSectionEl.classList.add('reveal');
    }
  }

  const configHidden =
    Boolean(state.configCollapsed) && hasPlan && !state.gpxError && !state.calculating;
  if (configHidden !== prevConfigHidden) {
    prevConfigHidden = configHidden;
    configEl.hidden = configHidden;
    retrySectionEl.hidden = !configHidden;
    if (!configHidden) {
      configEl.classList.remove('reveal');
      void configEl.offsetWidth;
      configEl.classList.add('reveal');
    }
  }
});

if (params.get('demo') === 'viveza') {
  loadVivezaRoute(store).then(() => {
    if (store.getState().route) {
      runCalculation(store, { focusResults: false, minDelayMs: 0 });
    }
  });
}
