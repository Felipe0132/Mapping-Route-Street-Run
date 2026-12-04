import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { computePlan, RELIEF } from './model.js';
import {
  formatPace,
  formatDuration,
  formatKmRange,
  formatSignedPct,
  formatMeters,
} from './format.js';

function parseTrkptsForTest(xmlText) {
  const points = [];
  const trkptRegex = /<trkpt\b([^>]*)>([\s\S]*?)<\/trkpt>/g;
  let match;
  while ((match = trkptRegex.exec(xmlText)) !== null) {
    const attrs = match[1];
    const body = match[2];
    const latMatch = /\blat="([^"]+)"/.exec(attrs);
    const lonMatch = /\blon="([^"]+)"/.exec(attrs);
    const eleMatch = /<ele>([^<]+)<\/ele>/.exec(body);
    if (!latMatch || !lonMatch || !eleMatch) continue;
    const lat = Number(latMatch[1]);
    const lng = Number(lonMatch[1]);
    const elev = Number(eleMatch[1].trim());
    const prev = points[points.length - 1];
    if (!prev || prev.lat !== lat || prev.lng !== lng || prev.elev !== elev) {
      points.push({ lat, lng, elev });
    }
  }
  return points;
}

describe('computePlan - Corrida Viveza com pace base 05:30', () => {
  const here = dirname(fileURLToPath(import.meta.url));
  const gpxPath = resolve(here, '../../public/Corrida_Viveza.gpx');
  const gpxText = readFileSync(gpxPath, 'utf-8');
  const points = parseTrkptsForTest(gpxText);
  const plan = computePlan(points, 330);

  it('gera 6 segmentos com relevos e intervalos exatos', () => {
    assert.equal(plan.segments.length, 6);
    assert.equal(plan.isLoop, true);

    assert.deepEqual(
      plan.segments.map((s) => s.relief),
      [
        RELIEF.PLANO,
        RELIEF.SUBIDA,
        RELIEF.PLANO,
        RELIEF.DESCIDA,
        RELIEF.PLANO,
        RELIEF.PLANO,
      ]
    );

    assert.deepEqual(
      plan.segments.map((s) => formatKmRange(s.kmStart, s.kmEnd)),
      [
        '0,00–1,61',
        '1,61–2,25',
        '2,25–2,57',
        '2,57–3,21',
        '3,21–4,18',
        '4,18–4,96',
      ]
    );
  });

  it('reproduz distâncias, inclinações, ajustes, paces e tempos exatos', () => {
    assert.deepEqual(
      plan.segments.map((s) => Math.round(s.dist)),
      [1608, 642, 324, 642, 968, 773]
    );

    assert.deepEqual(
      plan.segments.map((s) => formatSignedPct(s.inc, 1)),
      ['+1,9%', '+7,7%', '+1,0%', '−7,8%', '−1,7%', '−0,5%']
    );

    assert.deepEqual(
      plan.segments.map((s) => formatSignedPct(s.adjustPct, 1)),
      ['+5,0%', '+49,1%', '+5,0%', '−10,3%', '−2,2%', '−5,9%']
    );

    assert.deepEqual(
      plan.segments.map((s) => formatPace(s.paceSec)),
      ['05:46', '08:12', '05:46', '04:55', '05:22', '05:10']
    );

    assert.deepEqual(
      plan.segments.map((s) => formatDuration(s.timeSec)),
      ['09:17', '05:15', '01:52', '03:09', '05:12', '04:00']
    );
  });

  it('reproduz os totais da prova', () => {
    assert.equal(formatMeters(plan.totals.dist), '4.956 m');
    assert.equal(Math.round(plan.totals.up), 75);
    assert.equal(Math.round(plan.totals.down), 75);
    assert.equal(formatDuration(plan.totals.timeSec), '28:47');
    assert.equal(formatPace(plan.totals.avgPaceSec), '05:48');
  });
});
