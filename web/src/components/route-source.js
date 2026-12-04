import { parseGpx, GpxFormatError } from '../core/gpx.js';
import { haversineDistance } from '../core/geo.js';
import { formatKm } from '../core/format.js';

function formatFileSize(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1).replace('.', ',')} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}

function summarizePoints(points) {
  let dist = 0;
  for (let i = 0; i < points.length - 1; i += 1) {
    dist += haversineDistance(points[i], points[i + 1]);
  }
  const isLoop = haversineDistance(points[0], points[points.length - 1]) < 150;
  return {
    kmStr: formatKm(dist / 1000),
    isLoop,
  };
}

export async function loadVivezaRoute(store) {
  store.setState({
    routeMode: 'viveza',
    routeLoading: true,
    gpxError: null,
  });

  try {
    const response = await fetch('./public/Corrida_Viveza.gpx');
    if (!response.ok) {
      throw new Error('Não foi possível carregar o arquivo de exemplo.');
    }
    const text = await response.text();
    const points = parseGpx(text);
    const { kmStr, isLoop } = summarizePoints(points);

    store.setState({
      routeMode: 'viveza',
      routeLoading: false,
      gpxError: null,
      route: {
        id: 'viveza',
        label: 'Corrida Viveza (exemplo)',
        shortLabel: 'Corrida Viveza',
        isDemo: true,
        points,
        metaText: `Corrida Viveza · ${kmStr} km · ${isLoop ? 'circuito' : 'trajeto aberto'}`,
      },
    });
  } catch (err) {
    store.setState({
      routeLoading: false,
      route: null,
      gpxError:
        err instanceof GpxFormatError
          ? { code: err.code, detail: err.detail }
          : { code: 'not_xml', detail: 'Erro ao buscar o arquivo de exemplo da Corrida Viveza.' },
    });
  }
}

export function mountRouteSource(container, store) {
  const UPLOAD_ICON = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>`;
  const FLAG_ICON = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>`;
  const CHECK_ICON = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>`;
  const CLOUD_ICON = `<svg class="dropzone-icon" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 16l-4-4-4 4"/><path d="M12 12v9"/><path d="M20.39 18.39A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.3"/></svg>`;

  container.innerHTML = `
    <fieldset id="route-fieldset" class="field-group" tabindex="-1">
      <legend>Origem da rota</legend>
      <div class="route-options">
        <div id="card-upload" class="radio-card">
          <span class="radio-card-check" aria-hidden="true">${CHECK_ICON}</span>
          <label class="radio-card-header" for="radio-upload">
            <input type="radio" id="radio-upload" name="route-source" value="upload" />
            <span class="radio-card-icon" aria-hidden="true">${UPLOAD_ICON}</span>
            <span class="radio-card-title">Enviar meu GPX</span>
          </label>
          <p class="radio-card-desc">Use um trajeto salvo pelo relógio, Strava ou aplicativo de corrida.</p>
          <div id="upload-controls" hidden>
            <input
              id="gpx-file-input"
              class="sr-only"
              type="file"
              accept=".gpx,application/gpx+xml,text/xml,application/xml"
              aria-label="Selecionar arquivo .gpx"
            />
            <div id="gpx-dropzone" class="dropzone">
              ${CLOUD_ICON}
              <p class="dropzone-desktop-hint">Arraste e solte seu arquivo .gpx aqui ou</p>
              <button type="button" id="select-gpx-btn" class="btn-secondary">
                Selecionar arquivo .gpx
              </button>
            </div>
            <div id="uploaded-file-chip" class="file-selected-chip" hidden>
              <div class="file-selected-meta">
                <span id="uploaded-file-name" class="file-selected-name"></span>
                <span id="uploaded-file-info" class="file-selected-info num"></span>
              </div>
              <button type="button" id="change-gpx-btn" class="btn-secondary">
                Trocar arquivo
              </button>
            </div>
          </div>
        </div>

        <div id="card-viveza" class="radio-card">
          <span class="radio-card-check" aria-hidden="true">${CHECK_ICON}</span>
          <label class="radio-card-header" for="radio-viveza">
            <input type="radio" id="radio-viveza" name="route-source" value="viveza" />
            <span class="radio-card-icon" aria-hidden="true">${FLAG_ICON}</span>
            <span class="radio-card-title">Usar exemplo da Corrida Viveza</span>
          </label>
          <p class="radio-card-desc">Circuito de ~5 km para experimentar o fluxo sem ter um arquivo.</p>
          <div id="viveza-chip" class="file-selected-chip" hidden>
            <span id="viveza-meta-text" class="file-selected-name num"></span>
          </div>
        </div>
      </div>
    </fieldset>
  `;

  const cardUpload = container.querySelector('#card-upload');
  const cardViveza = container.querySelector('#card-viveza');
  const radioUpload = container.querySelector('#radio-upload');
  const radioViveza = container.querySelector('#radio-viveza');
  const uploadControls = container.querySelector('#upload-controls');
  const fileInput = container.querySelector('#gpx-file-input');
  const dropzone = container.querySelector('#gpx-dropzone');
  const selectBtn = container.querySelector('#select-gpx-btn');
  const changeBtn = container.querySelector('#change-gpx-btn');
  const fileChip = container.querySelector('#uploaded-file-chip');
  const fileNameEl = container.querySelector('#uploaded-file-name');
  const fileInfoEl = container.querySelector('#uploaded-file-info');
  const vivezaChip = container.querySelector('#viveza-chip');
  const vivezaMetaEl = container.querySelector('#viveza-meta-text');

  async function handleFile(file) {
    if (!file) return;
    store.setState({ routeMode: 'upload', routeLoading: true, gpxError: null, configCollapsed: false });
    try {
      const text = await file.text();
      const points = parseGpx(text);
      const { kmStr, isLoop } = summarizePoints(points);
      const sizeStr = formatFileSize(file.size);
      const infoParts = [sizeStr, `${kmStr} km`, isLoop ? 'circuito' : 'trajeto aberto'].filter(Boolean);

      store.setState({
        routeMode: 'upload',
        routeLoading: false,
        gpxError: null,
        route: {
          id: `file:${file.name}:${file.size}:${file.lastModified}`,
          label: file.name,
          shortLabel: file.name.replace(/\.gpx$/i, ''),
          isDemo: false,
          points,
          metaText: infoParts.join(' · '),
        },
      });
    } catch (err) {
      store.setState({
        routeMode: 'upload',
        routeLoading: false,
        route: null,
        gpxError:
          err instanceof GpxFormatError
            ? { code: err.code, detail: err.detail, fileName: file.name }
            : { code: 'not_xml', detail: 'Não foi possível ler o arquivo selecionado.', fileName: file.name },
      });
    }
  }

  function openFilePicker() {
    fileInput.value = '';
    fileInput.click();
  }

  radioUpload.addEventListener('change', () => {
    if (radioUpload.checked) {
      const state = store.getState();
      const keepingUploadedRoute = state.route && !state.route.isDemo ? state.route : null;
      store.setState({
        routeMode: 'upload',
        route: keepingUploadedRoute,
        gpxError: null,
      });
    }
  });

  radioViveza.addEventListener('change', () => {
    if (radioViveza.checked) {
      loadVivezaRoute(store);
    }
  });

  selectBtn.addEventListener('click', openFilePicker);
  changeBtn.addEventListener('click', openFilePicker);

  fileInput.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  });

  dropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropzone.classList.add('is-dragover');
  });

  dropzone.addEventListener('dragleave', () => {
    dropzone.classList.remove('is-dragover');
  });

  dropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.classList.remove('is-dragover');
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      radioUpload.checked = true;
      handleFile(file);
    }
  });

  function render(state) {
    const isUpload = state.routeMode === 'upload';
    const isViveza = state.routeMode === 'viveza';

    radioUpload.checked = isUpload;
    radioViveza.checked = isViveza;
    cardUpload.classList.toggle('is-selected', isUpload);
    cardViveza.classList.toggle('is-selected', isViveza);

    uploadControls.hidden = !isUpload;

    if (isUpload && state.route && !state.route.isDemo) {
      dropzone.hidden = true;
      fileChip.hidden = false;
      fileNameEl.textContent = state.route.label;
      fileInfoEl.textContent = state.route.metaText;
    } else {
      dropzone.hidden = false;
      fileChip.hidden = true;
    }

    if (isViveza && (state.routeLoading || (state.route && state.route.isDemo))) {
      vivezaChip.hidden = false;
      vivezaMetaEl.textContent = state.routeLoading
        ? 'Carregando exemplo da Corrida Viveza…'
        : state.route.metaText;
    } else {
      vivezaChip.hidden = true;
    }
  }

  let prevKey = '';
  store.subscribe((state) => {
    const key = `${state.routeMode}|${state.routeLoading}|${state.route?.id}|${state.gpxError?.code}`;
    if (key !== prevKey) {
      prevKey = key;
      render(state);
    }
  });

  render(store.getState());

  return { openFilePicker };
}
