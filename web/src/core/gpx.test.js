import { describe, it, expect } from 'vitest';
import { parseGpx, GpxFormatError } from './gpx.js';

describe('parseGpx', () => {
  it('rejeita XML inválido com código not_xml', () => {
    expect(() => parseGpx('isto não é xml <<<')).toThrow(GpxFormatError);
    try {
      parseGpx('isto não é xml <<<');
    } catch (err) {
      expect(err.code).toBe('not_xml');
    }
  });

  it('rejeita GPX sem trilha (<trk>) com código no_track', () => {
    const gpx = '<gpx version="1.1"><wpt lat="-20.1" lon="-44.8"><ele>700</ele></wpt></gpx>';
    expect(() => parseGpx(gpx)).toThrow(GpxFormatError);
    try {
      parseGpx(gpx);
    } catch (err) {
      expect(err.code).toBe('no_track');
    }
  });

  it('rejeita trkpt sem elevação (<ele>) com código missing_data', () => {
    const gpx = `
      <gpx version="1.1">
        <trk>
          <trkseg>
            <trkpt lat="-20.1" lon="-44.8"></trkpt>
            <trkpt lat="-20.2" lon="-44.9"><ele>710</ele></trkpt>
          </trkseg>
        </trk>
      </gpx>
    `;
    expect(() => parseGpx(gpx)).toThrow(GpxFormatError);
    try {
      parseGpx(gpx);
    } catch (err) {
      expect(err.code).toBe('missing_data');
    }
  });

  it('extrai pontos válidos e remove duplicatas consecutivas', () => {
    const gpx = `
      <gpx version="1.1" xmlns="http://www.topografix.com/GPX/1/1">
        <trk><trkseg>
          <trkpt lat="-20.1" lon="-44.8"><ele>700</ele></trkpt>
          <trkpt lat="-20.1" lon="-44.8"><ele>700</ele></trkpt>
          <trkpt lat="-20.105" lon="-44.805"><ele>712.5</ele></trkpt>
        </trkseg></trk>
      </gpx>
    `;
    const points = parseGpx(gpx);
    expect(points).toEqual([
      { lat: -20.1, lng: -44.8, elev: 700 },
      { lat: -20.105, lng: -44.805, elev: 712.5 },
    ]);
  });
});
