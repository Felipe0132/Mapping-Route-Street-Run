import { haversineDistance, elevation } from './geo.js';

export const RELIEF = Object.freeze({
  SUBIDA: 'Subida',
  DESCIDA: 'Descida',
  PLANO: 'Plano',
});

const TRESHOLD_INC = 3;
const TRESHOLD_DIST = 320;

function roundTo(value, decimals) {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function maxByAbs(values) {
  if (!values || values.length === 0) return 0;
  let best = values[0];
  for (let i = 1; i < values.length; i += 1) {
    if (Math.abs(values[i]) > Math.abs(best)) {
      best = values[i];
    }
  }
  return best;
}

function classifyRelief(inc) {
  if (inc >= TRESHOLD_INC) return RELIEF.SUBIDA;
  if (inc < -TRESHOLD_INC) return RELIEF.DESCIDA;
  return RELIEF.PLANO;
}

/**
 * Polinômio de 5ª ordem de Minetti et al. (2002) para custo energético em função da inclinação (decimal).
 */
export function minettiCost(i) {
  return (
    155.4 * i ** 5 -
    30.4 * i ** 4 -
    43.3 * i ** 3 +
    46.3 * i ** 2 +
    19.5 * i +
    3.6
  );
}

/**
 * Fator multiplicador de esforço sobre o pace plano a partir da inclinação em percentual.
 * Descidas são limitadas a -2% (-0.02) por segurança biomecânica.
 */
export function effortFactor(incPct) {
  let i = incPct / 100.0;
  if (i < -0.02) {
    i = -0.02;
  }
  const gastoInc = minettiCost(i);
  const gastoPlan = minettiCost(0);
  return gastoInc / gastoPlan;
}

/**
 * Discretiza os pontos GPX em arestas de ~320 m classificadas em Subida, Descida ou Plano.
 */
export function pointsToEdges(points) {
  if (!points || points.length < 2) return [];

  const edges = [];
  let firstNode = points[0];
  let distAcum = 0;
  let coordsSeg = [];
  let up = 0;
  let down = 0;
  let nodeIdx = 0;

  for (let i = 0; i < points.length - 1; i += 1) {
    const u = points[i];
    const v = points[i + 1];

    distAcum += haversineDistance(u, v);
    coordsSeg.push([u.lat, u.lng]);

    const [upAux, downAux] = elevation(u, v);
    up += upAux;
    down += downAux;

    if (distAcum >= TRESHOLD_DIST) {
      coordsSeg.push([v.lat, v.lng]);
      const [upCon, downCon] = elevation(firstNode, v);
      const inc = ((upCon - downCon) / distAcum) * 100;
      const tipo = classifyRelief(inc);

      edges.push({
        u: `p_${nodeIdx}`,
        v: `p_${nodeIdx + 1}`,
        distance: distAcum,
        coords: coordsSeg,
        up,
        down,
        inc,
        relevo: tipo,
      });

      firstNode = v;
      nodeIdx += 1;
      distAcum = 0;
      coordsSeg = [];
      up = 0;
      down = 0;
    }
  }

  if (distAcum > 0 && coordsSeg.length > 0) {
    const lastPt = points[points.length - 1];
    coordsSeg.push([lastPt.lat, lastPt.lng]);
    const [upCon, downCon] = elevation(firstNode, lastPt);
    const inc = distAcum > 0 ? ((upCon - downCon) / distAcum) * 100 : 0;
    const tipo = classifyRelief(inc);

    edges.push({
      u: `p_${nodeIdx}`,
      v: `p_${nodeIdx + 1}`,
      distance: distAcum,
      coords: coordsSeg,
      up,
      down,
      inc,
      relevo: tipo,
    });
  }

  return edges;
}

/**
 * Agrupa arestas consecutivas do mesmo relevo até o limite de distância (20% do percurso).
 */
export function groupByRelief(edges, maxDist = null) {
  if (!edges || edges.length === 0) return [];

  const blocos = [];
  let firstNode = null;
  let relevoAtual = null;
  let distAcum = 0;
  let coordsSeg = [];
  let upAcum = 0;
  let downAcum = 0;
  let incSeg = [];
  let lastV = null;

  for (const edge of edges) {
    const { relevo, distance: dist = 0, coords = [], up = 0, down = 0, inc = 0, u, v } = edge;
    lastV = v;

    if (firstNode === null) {
      firstNode = u;
      relevoAtual = relevo;
    }

    const dentroDoLimite = maxDist === null || distAcum + dist <= maxDist;

    if (relevo === relevoAtual && dentroDoLimite) {
      distAcum += dist;
      coordsSeg.push(...coords);
      upAcum += up;
      downAcum += down;
      incSeg.push(inc);
    } else {
      if (distAcum > 0) {
        blocos.push({
          u: firstNode,
          v: u,
          distance: distAcum,
          coords: coordsSeg,
          relevo: relevoAtual,
          up: upAcum,
          down: downAcum,
          inc: maxByAbs(incSeg),
          inc_seg: [...incSeg],
        });
      }

      firstNode = u;
      relevoAtual = relevo;
      distAcum = dist;
      coordsSeg = [...coords];
      upAcum = up;
      downAcum = down;
      incSeg = [inc];
    }
  }

  if (relevoAtual !== null && firstNode !== null && distAcum > 0) {
    blocos.push({
      u: firstNode,
      v: lastV,
      distance: distAcum,
      coords: coordsSeg,
      relevo: relevoAtual,
      up: upAcum,
      down: downAcum,
      inc: maxByAbs(incSeg),
      inc_seg: [...incSeg],
    });
  }

  return blocos;
}

/**
 * Aplica aquecimento, progressão, sprint final e Minetti, fundindo blocos adjacentes equivalentes.
 */
export function computeFactorsAndMerge(blocos, minDistProgressao) {
  if (!blocos || blocos.length === 0) return [];

  let contadorPlanos = 0;
  let ultimoFatorPlano = 1.0;

  for (const bloco of blocos) {
    const isPlano = bloco.relevo === RELIEF.PLANO;
    let fator;

    if (isPlano) {
      contadorPlanos += 1;
      if (contadorPlanos === 1) {
        fator = 1.05;
      } else if (bloco.distance > minDistProgressao) {
        fator = Math.max(0.95, 1.0 - (contadorPlanos - 1) * 0.0075);
      } else {
        fator = ultimoFatorPlano;
      }
      ultimoFatorPlano = fator;
    } else {
      fator = effortFactor(bloco.inc);
    }

    bloco.fator = fator;
  }

  const blocosJuntados = [];
  for (const bloco of blocos) {
    const anterior = blocosJuntados[blocosJuntados.length - 1];
    if (
      anterior &&
      bloco.relevo === anterior.relevo &&
      roundTo(bloco.fator ?? 1.0, 4) === roundTo(anterior.fator ?? 1.0, 4)
    ) {
      anterior.v = bloco.v;
      anterior.distance += bloco.distance;
      anterior.coords.push(...bloco.coords);
      anterior.up += bloco.up;
      anterior.down += bloco.down;
      anterior.inc_seg.push(...(bloco.inc_seg ?? [bloco.inc ?? 0]));
      anterior.inc = maxByAbs(anterior.inc_seg);
    } else {
      blocosJuntados.push({
        ...bloco,
        coords: [...bloco.coords],
        inc_seg: [...(bloco.inc_seg ?? [bloco.inc ?? 0])],
      });
    }
  }

  const indicesPlanos = [];
  blocosJuntados.forEach((b, idx) => {
    if (b.relevo === RELIEF.PLANO) {
      indicesPlanos.push(idx + 1);
    }
  });
  const ultimoPlano = indicesPlanos.length > 0 ? indicesPlanos[indicesPlanos.length - 1] : null;

  blocosJuntados.forEach((bloco, idx) => {
    const i = idx + 1;
    let fatorFinal = bloco.fator;
    const isPlano = bloco.relevo === RELIEF.PLANO;

    if (i === ultimoPlano && i !== 1) {
      fatorFinal = fatorFinal * 0.97;
    } else if (isPlano) {
      fatorFinal = Math.max(0.95, fatorFinal);
    }

    const variacaoPct = (fatorFinal - 1.0) * 100.0;
    bloco.fator = roundTo(fatorFinal, 4);
    bloco.esforco_extra_pct = roundTo(variacaoPct, 2);
  });

  return blocosJuntados;
}

/**
 * Executa o pipeline completo a partir dos pontos GPX e do pace base em segundos.
 */
export function computePlan(points, paceBaseSec) {
  let totalRawDist = 0;
  const profile = [{ km: 0, elev: points[0].elev }];

  for (let i = 0; i < points.length - 1; i += 1) {
    totalRawDist += haversineDistance(points[i], points[i + 1]);
    profile.push({
      km: totalRawDist / 1000.0,
      elev: points[i + 1].elev,
    });
  }

  const lim20per = totalRawDist * 0.2;
  const edges = pointsToEdges(points);
  const rawBlocks = groupByRelief(edges, lim20per);
  const minDistProg = lim20per * 0.7;
  const mergedBlocks = computeFactorsAndMerge(rawBlocks, minDistProg);

  let distAcum = 0;
  let upTotal = 0;
  let downTotal = 0;
  let totalTimeSec = 0;

  const segments = mergedBlocks.map((b, idx) => {
    const kmStart = distAcum / 1000.0;
    distAcum += b.distance;
    const kmEnd = distAcum / 1000.0;

    upTotal += b.up;
    downTotal += b.down;

    const paceSec = roundTo(paceBaseSec * b.fator, 2);
    const timeSec = (b.distance / 1000.0) * paceSec;
    totalTimeSec += timeSec;

    return {
      n: idx + 1,
      u: b.u,
      v: b.v,
      kmStart,
      kmEnd,
      relief: b.relevo,
      dist: b.distance,
      inc: b.inc,
      factor: b.fator,
      adjustPct: b.esforco_extra_pct,
      paceSec,
      timeSec,
      coords: b.coords,
      up: b.up,
      down: b.down,
    };
  });

  const avgPaceSec = distAcum > 0 ? totalTimeSec / (distAcum / 1000.0) : paceBaseSec;
  const totalAdjustPct = paceBaseSec > 0 ? ((avgPaceSec / paceBaseSec) - 1.0) * 100.0 : 0.0;
  const isLoop = haversineDistance(points[0], points[points.length - 1]) < 150;

  return {
    segments,
    totals: {
      dist: distAcum,
      up: upTotal,
      down: downTotal,
      timeSec: totalTimeSec,
      avgPaceSec,
      adjustPct: totalAdjustPct,
    },
    profile,
    isLoop,
  };
}
