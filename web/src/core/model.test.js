import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseGpx } from './gpx.js';
import { computePlan, RELIEF } from './model.js';
import {
  formatPace,
  formatDuration,
  formatKmRange,
  formatSignedPct,
  formatMeters,
} from './format.js';

describe('computePlan - Corrida Viveza com pace base 05:30', () => {
  const gpxPath = resolve(process.cwd(), 'public/Corrida_Viveza.gpx');
  const gpxText = readFileSync(gpxPath, 'utf-8');
  const points = parseGpx(gpxText);
  const plan = computePlan(points, 330);

  it('gera 6 segmentos com relevos e intervalos exatos', () => {
    expect(plan.segments).toHaveLength(6);
    expect(plan.isLoop).toBe(true);

    expect(plan.segments.map((s) => s.relief)).toEqual([
      RELIEF.PLANO,
      RELIEF.SUBIDA,
      RELIEF.PLANO,
      RELIEF.DESCIDA,
      RELIEF.PLANO,
      RELIEF.PLANO,
    ]);

    expect(
      plan.segments.map((s) => formatKmRange(s.kmStart, s.kmEnd))
    ).toEqual([
      '0,00–1,61',
      '1,61–2,25',
      '2,25–2,57',
      '2,57–3,21',
      '3,21–4,18',
      '4,18–4,96',
    ]);
  });

  it('reproduz distâncias, inclinações, ajustes, paces e tempos exatos', () => {
    expect(plan.segments.map((s) => Math.round(s.dist))).toEqual([
      1608, 642, 324, 642, 968, 773,
    ]);

    expect(
      plan.segments.map((s) => formatSignedPct(s.inc, 1))
    ).toEqual(['+1,9%', '+7,7%', '+1,0%', '−7,8%', '−1,7%', '−0,5%']);

    expect(
      plan.segments.map((s) => formatSignedPct(s.adjustPct, 1))
    ).toEqual(['+5,0%', '+49,1%', '+5,0%', '−10,3%', '−2,2%', '−5,9%']);

    expect(
      plan.segments.map((s) => formatPace(s.paceSec))
    ).toEqual(['05:46', '08:12', '05:46', '04:55', '05:22', '05:10']);

    expect(
      plan.segments.map((s) => formatDuration(s.timeSec))
    ).toEqual(['09:17', '05:15', '01:52', '03:09', '05:12', '04:00']);
  });

  it('reproduz os totais da prova', () => {
    expect(formatMeters(plan.totals.dist)).toBe('4.956 m');
    expect(Math.round(plan.totals.up)).toBe(75);
    expect(Math.round(plan.totals.down)).toBe(75);
    expect(formatDuration(plan.totals.timeSec)).toBe('28:47');
    expect(formatPace(plan.totals.avgPaceSec)).toBe('05:48');
  });
});
