import { buildZip } from '../core/exporters.js';

const DOWNLOAD_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`;

export function mountDownload(container, store) {
  container.className = 'download-box';
  container.innerHTML = `
    <button type="button" id="download-zip-btn" class="btn-secondary">
      ${DOWNLOAD_SVG}
      <span>Baixar resultados (.zip)</span>
    </button>
    <details class="more-details">
      <summary>Mais detalhes do pacote (.zip)</summary>
      <div class="more-details-body">
        <div class="download-contents-row">
          <span>Inclui:</span>
          <span class="format-chip">Pace e altimetria (PNG)</span>
          <span class="format-chip">Grafo (PNG)</span>
          <span class="format-chip">Tabela (CSV)</span>
          <span class="format-chip">Gephi (GEXF)</span>
          <span class="format-chip">Relatório (DAT)</span>
        </div>
      </div>
    </details>
    <p id="download-status" class="sr-only" role="status" aria-live="polite"></p>
  `;

  const btn = container.querySelector('#download-zip-btn');
  const statusEl = container.querySelector('#download-status');

  btn.addEventListener('click', async () => {
    const { plan, resultConfig } = store.getState();
    if (!plan || !resultConfig || btn.disabled) return;

    btn.disabled = true;
    btn.innerHTML = `<span class="spinner" aria-hidden="true"></span><span>Gerando…</span>`;
    statusEl.textContent = 'Gerando arquivo ZIP com os resultados…';

    try {
      const { blob, filename } = await buildZip(
        plan,
        resultConfig.paceBaseSec,
        resultConfig.routeLabel,
        resultConfig.routeShortLabel
      );

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      statusEl.textContent = `Pacote ${filename} pronto para download.`;
    } catch {
      statusEl.textContent = 'Não foi possível gerar o arquivo ZIP.';
    } finally {
      btn.disabled = false;
      btn.innerHTML = `${DOWNLOAD_SVG}<span>Baixar resultados (.zip)</span>`;
    }
  });
}
