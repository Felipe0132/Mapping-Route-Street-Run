import { RELIEF } from '../core/model.js';

export function getReliefClass(relief) {
  if (relief === RELIEF.SUBIDA) return 'is-up';
  if (relief === RELIEF.DESCIDA) return 'is-down';
  return 'is-flat';
}

export function getReliefSymbolText(relief) {
  if (relief === RELIEF.SUBIDA) return '↗';
  if (relief === RELIEF.DESCIDA) return '↘';
  return '—';
}

/**
 * Ícone SVG inline com aria-hidden="true" para subida (↗), descida (↘) e plano (linha horizontal).
 */
export function renderReliefSvg(relief, size = 14) {
  if (relief === RELIEF.SUBIDA) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3 13L13 3M13 3H6M13 3V10" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  }
  if (relief === RELIEF.DESCIDA) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3 3L13 13M13 13H6M13 13V6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  }
  return `<svg width="${size}" height="${size}" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M2 8H14" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>`;
}

export function renderReliefBadge(relief) {
  const cls = getReliefClass(relief);
  return `<span class="relief-badge ${cls}">${renderReliefSvg(relief)}<span>${relief}</span></span>`;
}
