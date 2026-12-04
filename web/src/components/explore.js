import { mountMapView } from './map-view.js';
import { mountPaceElevationChart } from './pace-elevation-chart.js';
import { mountGraphView } from './graph-view.js';
import { mountSegmentsTab } from './segments-tab.js';
import { mountDownload } from './download.js';

const TABS = [
  { id: 'pace-elev', label: 'Pace e altimetria', panelId: 'panel-pace-elev' },
  { id: 'graph', label: 'Grafo', panelId: 'panel-graph' },
  { id: 'segments', label: 'Segmentos', panelId: 'panel-segments' },
];

export function mountExplore(container, store) {
  container.className = 'card';
  container.innerHTML = `
    <div class="explore-header">
      <span class="section-eyebrow">Etapa 3</span>
      <h2 id="explore-title">Explore o percurso</h2>
    </div>
    <div class="explore-grid">
      <div id="map-view-slot"></div>
      <div class="tabs-panel">
        <div class="tablist" role="tablist" aria-label="Análises do percurso">
          ${TABS.map(
            (t) => `
              <button
                type="button"
                role="tab"
                id="tab-${t.id}"
                class="tab-btn"
                data-tab="${t.id}"
                aria-controls="${t.panelId}"
                aria-selected="false"
                tabindex="-1"
              >${t.label}</button>
            `
          ).join('')}
        </div>

        <div id="panel-pace-elev" class="tabpanel" role="tabpanel" aria-labelledby="tab-pace-elev"></div>
        <div id="panel-graph" class="tabpanel" role="tabpanel" aria-labelledby="tab-graph" hidden></div>
        <div id="panel-segments" class="tabpanel" role="tabpanel" aria-labelledby="tab-segments" hidden></div>
      </div>
    </div>
    <div id="download-slot"></div>
  `;

  const mapSlot = container.querySelector('#map-view-slot');
  const panelPaceElev = container.querySelector('#panel-pace-elev');
  const panelGraph = container.querySelector('#panel-graph');
  const panelSegments = container.querySelector('#panel-segments');
  const downloadSlot = container.querySelector('#download-slot');
  const tabButtons = Array.from(container.querySelectorAll('[role="tab"]'));
  const tabPanels = {
    'pace-elev': panelPaceElev,
    graph: panelGraph,
    segments: panelSegments,
  };

  mountMapView(mapSlot, store);
  mountPaceElevationChart(panelPaceElev, store);
  mountGraphView(panelGraph, store);
  mountSegmentsTab(panelSegments, store);
  mountDownload(downloadSlot, store);

  function syncTabs(activeTab) {
    tabButtons.forEach((btn) => {
      const isSelected = btn.dataset.tab === activeTab;
      btn.setAttribute('aria-selected', String(isSelected));
      btn.setAttribute('tabindex', isSelected ? '0' : '-1');
      tabPanels[btn.dataset.tab].hidden = !isSelected;
    });
  }

  tabButtons.forEach((btn, idx) => {
    btn.addEventListener('click', () => {
      store.setState({ activeTab: btn.dataset.tab });
    });

    btn.addEventListener('keydown', (e) => {
      let nextIdx = null;
      if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabButtons.length;
      else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + tabButtons.length) % tabButtons.length;
      else if (e.key === 'Home') nextIdx = 0;
      else if (e.key === 'End') nextIdx = tabButtons.length - 1;

      if (nextIdx !== null) {
        e.preventDefault();
        const targetBtn = tabButtons[nextIdx];
        store.setState({ activeTab: targetBtn.dataset.tab });
        targetBtn.focus();
      }
    });
  });

  let prevTab = '';
  store.subscribe((state) => {
    if (state.activeTab !== prevTab) {
      prevTab = state.activeTab;
      syncTabs(state.activeTab);
    }
  });

  syncTabs(store.getState().activeTab);
}
