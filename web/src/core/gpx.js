export class GpxFormatError extends Error {
  /**
   * @param {'not_xml'|'no_track'|'missing_data'|'too_few'} code
   * @param {string} detail
   */
  constructor(code, detail) {
    super(detail);
    this.name = 'GpxFormatError';
    this.code = code;
    this.detail = detail;
  }
}

/**
 * Faz o parse de um texto GPX e retorna pontos [{ lat, lng, elev }].
 * Lança GpxFormatError quando a estrutura não é compatível.
 */
export function parseGpx(text) {
  if (typeof text !== 'string' || !text.trim()) {
    throw new GpxFormatError('not_xml', 'O arquivo está vazio ou não contém XML legível.');
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(text, 'application/xml');

  const parserErrors = doc.getElementsByTagName('parsererror');
  if (parserErrors.length > 0) {
    throw new GpxFormatError(
      'not_xml',
      'Não foi possível interpretar o arquivo como XML válido.'
    );
  }

  const root = doc.documentElement;
  if (!root || root.localName.toLowerCase() !== 'gpx') {
    throw new GpxFormatError(
      'not_xml',
      'O elemento raiz esperado é <gpx>.'
    );
  }

  const tracks = doc.getElementsByTagNameNS('*', 'trk');
  if (!tracks || tracks.length === 0) {
    throw new GpxFormatError(
      'no_track',
      'Nenhuma trilha (<trk>) encontrada no arquivo GPX.'
    );
  }

  const points = [];
  let totalTrkpts = 0;

  for (const track of tracks) {
    const segments = track.getElementsByTagNameNS('*', 'trkseg');
    for (const segment of segments) {
      const trkpts = segment.getElementsByTagNameNS('*', 'trkpt');
      for (const pt of trkpts) {
        totalTrkpts += 1;
        const latAttr = pt.getAttribute('lat');
        const lonAttr = pt.getAttribute('lon');
        const eleNodes = pt.getElementsByTagNameNS('*', 'ele');
        const eleText = eleNodes.length > 0 ? eleNodes[0].textContent : null;

        if (latAttr === null || lonAttr === null || eleText === null || eleText.trim() === '') {
          throw new GpxFormatError(
            'missing_data',
            'Um ou mais pontos (<trkpt>) não possuem atributos lat/lon ou tag <ele>.'
          );
        }

        const lat = Number(latAttr);
        const lng = Number(lonAttr);
        const elev = Number(eleText.trim());

        if (!Number.isFinite(lat) || !Number.isFinite(lng) || !Number.isFinite(elev)) {
          throw new GpxFormatError(
            'missing_data',
            'Um ou mais pontos (<trkpt>) contêm valores inválidos em lat, lon ou <ele>.'
          );
        }

        const prev = points[points.length - 1];
        if (!prev || prev.lat !== lat || prev.lng !== lng || prev.elev !== elev) {
          points.push({ lat, lng, elev });
        }
      }
    }
  }

  if (totalTrkpts === 0) {
    throw new GpxFormatError(
      'no_track',
      'A trilha (<trk>) não possui segmentos (<trkseg>) com pontos (<trkpt>).'
    );
  }

  if (points.length < 2) {
    throw new GpxFormatError(
      'too_few',
      'O GPX precisa de pelo menos 2 pontos distintos para calcular o percurso.'
    );
  }

  return points;
}
