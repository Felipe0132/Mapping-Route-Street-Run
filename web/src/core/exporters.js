import { RELIEF } from '../core/model.js';

const JSZip = window.JSZip;
import {
  formatDuration,
  formatPace,
  formatSignedPct,
  slugifyRouteName,
} from './format.js';
import {
  EXPORT_CHART_PALETTE,
  renderPaceElevationSvg,
} from '../components/pace-elevation-chart.js';
import { renderGraphSvg } from '../components/graph-view.js';

function reliefLabelCsv(relief) {
  if (relief === RELIEF.SUBIDA) return 'Subida';
  if (relief === RELIEF.DESCIDA) return 'Descida';
  return 'Plano';
}

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function colorRgbForRelief(relief) {
  if (relief === RELIEF.SUBIDA) return [231, 76, 60];
  if (relief === RELIEF.DESCIDA) return [29, 131, 72];
  return [52, 152, 219];
}

export function buildCsv(plan) {
  const header =
    'Trecho,Km Referência,Relevo,Distância,Inclinação,Ajuste / Esforço,Pace Sugerido,Tempo no Trecho';
  const rows = plan.segments.map((seg) => {
    const kmRef = `Km ${seg.kmStart.toFixed(2)} a ${seg.kmEnd.toFixed(2)}`;
    const dist = `${Math.round(seg.dist)} m`;
    const inc = formatSignedPct(seg.inc, 1, true).replace(',', '.');
    const adj = formatSignedPct(seg.adjustPct, 1, true).replace(',', '.');
    const pace = `${formatPace(seg.paceSec)} min/km`;
    const tempo = formatDuration(seg.timeSec);
    return `Segmento #${seg.n},${kmRef},${reliefLabelCsv(seg.relief)},${dist},${inc},${adj},${pace},${tempo}`;
  });

  const totalDist = `${Math.round(plan.totals.dist)} m`;
  const totalKm = (plan.totals.dist / 1000).toFixed(2);
  const totalAdj = formatSignedPct(plan.totals.adjustPct, 1, true).replace(',', '.');
  const avgPace = `${formatPace(plan.totals.avgPaceSec)} min/km`;
  const totalTime = formatDuration(plan.totals.timeSec);
  rows.push(
    `Total / Geral,Km 0.00 a ${totalKm},—,${totalDist},—,${totalAdj},${avgPace},${totalTime}`
  );

  return '\uFEFF' + [header, ...rows].join('\n');
}

export function buildGexf(plan) {
  const n = plan.segments.length;
  const nodes = [];
  if (plan.isLoop) {
    for (let i = 0; i < n; i += 1) {
      const angle = -Math.PI / 2 + (2 * Math.PI * i) / n;
      nodes.push({
        id: `p_${i}`,
        label: i === 0 ? `Largada (p_${i})` : `p_${i}`,
        x: (70 * Math.cos(angle)).toFixed(1),
        y: (-70 * Math.sin(angle)).toFixed(1),
        color: i === 0 ? [46, 204, 113] : [52, 73, 94],
        size: i === 0 ? '8.0' : '6.0',
      });
    }
  } else {
    for (let i = 0; i <= n; i += 1) {
      nodes.push({
        id: `p_${i}`,
        label: i === 0 ? `Largada (p_${i})` : i === n ? `Chegada (p_${i})` : `p_${i}`,
        x: (i * 110).toFixed(1),
        y: '0.0',
        color: i === 0 ? [46, 204, 113] : i === n ? [231, 76, 60] : [52, 73, 94],
        size: i === 0 || i === n ? '8.0' : '6.0',
      });
    }
  }

  const nodesXml = nodes
    .map(
      (nd) => `      <node id="${escapeXml(nd.id)}" label="${escapeXml(nd.label)}">
        <viz:position x="${nd.x}" y="${nd.y}" z="0.0" />
        <viz:size value="${nd.size}" />
        <viz:color r="${nd.color[0]}" g="${nd.color[1]}" b="${nd.color[2]}" />
      </node>`
    )
    .join('\n');

  const edgesXml = plan.segments
    .map((seg, idx) => {
      const src = `p_${idx}`;
      const tgt = plan.isLoop ? `p_${(idx + 1) % n}` : `p_${idx + 1}`;
      const rgb = colorRgbForRelief(seg.relief);
      const kmRef = `Km ${seg.kmStart.toFixed(2)} a ${seg.kmEnd.toFixed(2)}`;
      const edgeLabel = `${seg.relief} (${seg.inc >= 0 ? '+' : ''}${seg.inc.toFixed(1)}%) | ${Math.round(seg.dist)}m [${seg.kmStart.toFixed(2)} a ${seg.kmEnd.toFixed(2)} km] | Esf. ${seg.adjustPct >= 0 ? '+' : ''}${seg.adjustPct.toFixed(1)}%`;
      const weight = Math.max(1.0, Math.min(2.8, 1.0 + Math.abs(seg.inc) * 0.22)).toFixed(1);

      return `      <edge id="${idx}" source="${src}" target="${tgt}" label="${escapeXml(edgeLabel)}" weight="${weight}">
        <viz:color r="${rgb[0]}" g="${rgb[1]}" b="${rgb[2]}" />
        <attvalues>
          <attvalue for="0" value="${escapeXml(seg.relief)}" />
          <attvalue for="1" value="${seg.dist.toFixed(1)}" />
          <attvalue for="2" value="${seg.inc.toFixed(2)}" />
          <attvalue for="3" value="${seg.up.toFixed(1)}" />
          <attvalue for="4" value="${seg.down.toFixed(1)}" />
          <attvalue for="5" value="${seg.adjustPct.toFixed(2)}" />
          <attvalue for="6" value="${escapeXml(kmRef)}" />
        </attvalues>
      </edge>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<gexf xmlns="http://www.gexf.net/1.2draft" xmlns:viz="http://www.gexf.net/1.1draft/viz" version="1.2">
  <graph defaultedgetype="directed" mode="static">
    <attributes class="edge" mode="static">
      <attribute id="0" title="relevo" type="string" />
      <attribute id="1" title="distancia_m" type="float" />
      <attribute id="2" title="inclinacao_pct" type="float" />
      <attribute id="3" title="subida_m" type="float" />
      <attribute id="4" title="descida_m" type="float" />
      <attribute id="5" title="esforco_pct" type="float" />
      <attribute id="6" title="km_referencia" type="string" />
    </attributes>
    <nodes>
${nodesXml}
    </nodes>
    <edges>
${edgesXml}
    </edges>
  </graph>
</gexf>
`;
}

export function buildDat(plan, paceBaseSec, routeLabel) {
  const now = new Date();
  const stamp = now.toLocaleString('pt-BR');
  const lines = [
    '='.repeat(70),
    'RECOMENDAÇÃO DE PACE - RESULTADO DA EXECUÇÃO',
    '='.repeat(70),
    `Gerado em: ${stamp}`,
    `Rota: ${routeLabel}`,
    '',
    `Pace base (plano): ${formatPace(paceBaseSec)} min/km`,
    `Distância total: ${Math.round(plan.totals.dist)} m`,
    `Subida total: ${Math.round(plan.totals.up)} m`,
    `Descida total: ${Math.round(plan.totals.down)} m`,
    `Blocos de relevo: ${plan.segments.length}`,
    `Tempo total previsto: ${formatDuration(plan.totals.timeSec)}`,
    `Pace médio geral: ${formatPace(plan.totals.avgPaceSec)} min/km`,
    '',
    'Arquivos nesta pasta:',
    '  - curva_pace_relevo.png  (gráfico de pace x relevo)',
    '  - grafo_topologia.png  (imagem da topologia do grafo)',
    '  - tabela_ritmo_recomendado.csv  (tabela de ritmos)',
    '  - grafo_gephi.gexf  (grafo para o Gephi)',
    '',
    '-'.repeat(70),
    'TABELA DE RITMO RECOMENDADO',
    '-'.repeat(70),
  ];

  for (const seg of plan.segments) {
    const kmRef = `Km ${seg.kmStart.toFixed(2)} a ${seg.kmEnd.toFixed(2)}`;
    const inc = formatSignedPct(seg.inc, 1, true);
    const adj = formatSignedPct(seg.adjustPct, 1, true);
    lines.push(
      `Segmento #${seg.n} | ${kmRef} | ${seg.relief.padEnd(7)} | ${String(Math.round(seg.dist)).padStart(5)} m | ${inc.padStart(6)} | ${adj.padStart(6)} | ${formatPace(seg.paceSec)} min/km | ${formatDuration(seg.timeSec)}`
    );
  }
  lines.push(
    `Total / Geral | Km 0.00 a ${(plan.totals.dist / 1000).toFixed(2)} | — | ${Math.round(plan.totals.dist)} m | — | ${formatSignedPct(plan.totals.adjustPct, 1, true)} | ${formatPace(plan.totals.avgPaceSec)} min/km | ${formatDuration(plan.totals.timeSec)}`
  );
  lines.push('');

  return lines.join('\n');
}

export function svgToPngBlob(svgString, width, height) {
  return new Promise((resolve, reject) => {
    const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();

    img.onload = () => {
      try {
        const scale = 2;
        const canvas = document.createElement('canvas');
        canvas.width = width * scale;
        canvas.height = height * scale;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.scale(scale, scale);
        ctx.drawImage(img, 0, 0, width, height);
        URL.revokeObjectURL(url);
        canvas.toBlob((blob) => {
          if (blob) resolve(blob);
          else reject(new Error('Falha ao converter SVG para PNG.'));
        }, 'image/png');
      } catch (err) {
        URL.revokeObjectURL(url);
        reject(err);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Não foi possível renderizar o SVG para exportação.'));
    };

    img.src = url;
  });
}

export async function buildZip(plan, paceBaseSec, routeLabel, routeShortLabel) {
  const zip = new JSZip();
  const folder = zip.folder('output');

  const chartRendered = renderPaceElevationSvg(plan, paceBaseSec, {
    width: 960,
    selectedSegment: null,
    palette: EXPORT_CHART_PALETTE,
    interactive: false,
  });
  const graphRendered = renderGraphSvg(plan, {
    width: 820,
    selectedSegment: null,
    palette: EXPORT_CHART_PALETTE,
    interactive: false,
  });

  const [chartPng, graphPng] = await Promise.all([
    svgToPngBlob(chartRendered.svg, chartRendered.width, chartRendered.height),
    svgToPngBlob(graphRendered.svg, graphRendered.width, graphRendered.height),
  ]);

  folder.file('curva_pace_relevo.png', chartPng);
  folder.file('grafo_topologia.png', graphPng);
  folder.file('tabela_ritmo_recomendado.csv', buildCsv(plan));
  folder.file('grafo_gephi.gexf', buildGexf(plan));
  folder.file('output.dat', buildDat(plan, paceBaseSec, routeLabel));

  const blob = await zip.generateAsync({ type: 'blob' });
  const slug = slugifyRouteName(routeShortLabel);
  const paceTag = formatPace(paceBaseSec).replace(':', '-');
  const filename = `recomendador-de-pace_${slug}_${paceTag}.zip`;

  return { blob, filename };
}
