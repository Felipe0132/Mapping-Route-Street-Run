const MINUS = '\u2212'; // U+2212
const EN_DASH = '\u2013'; // U+2013

export function pad2(n) {
  return String(Math.floor(n)).padStart(2, '0');
}

/**
 * Formata segundos em mm:ss truncando minutos e segundos como no modelo Python.
 */
export function formatPace(sec) {
  const safe = Math.max(0, Number(sec) || 0);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  return `${pad2(mins)}:${pad2(secs)}`;
}

/**
 * Formata duração em mm:ss ou hh:mm:ss (truncando como no Python).
 */
export function formatDuration(sec) {
  const safe = Math.max(0, Number(sec) || 0);
  if (safe >= 3600) {
    const h = Math.floor(safe / 3600);
    const m = Math.floor((safe % 3600) / 60);
    const s = Math.floor(safe % 60);
    return `${pad2(h)}:${pad2(m)}:${pad2(s)}`;
  }
  const m = Math.floor(safe / 60);
  const s = Math.floor(safe % 60);
  return `${pad2(m)}:${pad2(s)}`;
}

/**
 * Formata número inteiro em pt-BR com separador de milhar (ex.: 4.956 m).
 */
export function formatMeters(meters) {
  return `${Math.round(meters).toLocaleString('pt-BR')} m`;
}

/**
 * Formata quilometragem com 2 casas decimais e vírgula (ex.: 1,61).
 */
export function formatKm(km) {
  return Number(km).toFixed(2).replace('.', ',');
}

/**
 * Formata intervalo de quilômetros com meia-risca (ex.: 0,00–1,61).
 */
export function formatKmRange(startKm, endKm) {
  return `${formatKm(startKm)}${EN_DASH}${formatKm(endKm)}`;
}

function roundHalfToEven(absVal, decimals) {
  const factor = 10 ** decimals;
  const scaled = absVal * factor;
  const floored = Math.floor(scaled);
  const diff = scaled - floored;
  let rounded;
  if (Math.abs(diff - 0.5) < 1e-9) {
    rounded = floored % 2 === 0 ? floored : floored + 1;
  } else {
    rounded = Math.round(scaled);
  }
  return rounded / factor;
}

/**
 * Formata percentual com sinal (+1,9% ou −7,8% com U+2212 na interface).
 */
export function formatSignedPct(val, decimals = 1, asciiMinus = false) {
  const sign = val < 0 ? -1 : 1;
  const roundedAbs = roundHalfToEven(Math.abs(val), decimals);
  const absFormatted = roundedAbs.toFixed(decimals).replace('.', ',');
  if (roundedAbs === 0) return `+0,${'0'.repeat(decimals)}%`;
  if (sign > 0) return `+${absFormatted}%`;
  return `${asciiMinus ? '-' : MINUS}${absFormatted}%`;
}

/**
 * Formata percentual sem sinal obrigatório (ex.: 149,1%).
 */
export function formatPct(val, decimals = 1) {
  return `${Number(val).toFixed(decimals).replace('.', ',')}%`;
}

export function slugifyRouteName(name) {
  return String(name || 'rota')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'rota';
}
