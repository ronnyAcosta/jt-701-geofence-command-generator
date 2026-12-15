import { coordinatesFormatConverter, normalizeLongitude } from './formatters';

// Original implementation, kept to prove the rewrite produces identical output
const legacyConverter = (coordinate) => {
  coordinate = String(coordinate).split('.');
  const dec = (Number(`0.${coordinate[1]}`) * 60).toFixed(4);
  coordinate[1] = dec < 10 ? String(`0${dec}`) : String(dec);
  return `${coordinate[0]}${coordinate[1]}`;
};

// Deterministic pseudo-random generator (mulberry32)
const seededRandom = (seed) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

describe('coordinatesFormatConverter', () => {
  test('converts decimal degrees to degrees + minutes', () => {
    expect(coordinatesFormatConverter(-69.912345)).toBe('-6954.7407');
    expect(coordinatesFormatConverter(18.4861)).toBe('1829.1660');
  });

  test('pads minutes below 10 with a leading zero', () => {
    expect(coordinatesFormatConverter(18.05)).toBe('1803.0000');
  });

  test('keeps the sign for values between -1 and 0', () => {
    expect(coordinatesFormatConverter(-0.5)).toBe('-030.0000');
  });

  test('handles integer coordinates (legacy returned NaN)', () => {
    expect(coordinatesFormatConverter(18)).toBe('1800.0000');
    expect(coordinatesFormatConverter(-70)).toBe('-7000.0000');
  });

  test('handles exponent notation (legacy returned NaN)', () => {
    expect(coordinatesFormatConverter(1e-7)).toBe('000.0000');
  });

  test('carries 60 minutes into the degrees', () => {
    expect(coordinatesFormatConverter(18.9999999)).toBe('1900.0000');
    expect(coordinatesFormatConverter(-69.9999999)).toBe('-7000.0000');
  });

  test('throws on non-numeric input', () => {
    expect(() => coordinatesFormatConverter(undefined)).toThrow(TypeError);
    expect(() => coordinatesFormatConverter('abc')).toThrow(TypeError);
  });

  test('matches the legacy output for realistic Leaflet coordinates', () => {
    const random = seededRandom(701);
    let compared = 0;
    for (let i = 0; i < 5000; i++) {
      const lat = random() * 170 - 85;
      const lng = random() * 360 - 180;
      for (const value of [lat, lng]) {
        const legacy = legacyConverter(value);
        // Skip only the inputs the legacy code got wrong
        if (legacy.includes('NaN') || legacy.endsWith('60.0000')) continue;
        expect(coordinatesFormatConverter(value)).toBe(legacy);
        compared++;
      }
    }
    expect(compared).toBeGreaterThan(9900);
  });
});

describe('normalizeLongitude', () => {
  test('keeps longitudes already in range', () => {
    expect(normalizeLongitude(-69.9)).toBeCloseTo(-69.9);
    expect(normalizeLongitude(0)).toBe(0);
  });

  test('wraps longitudes from other world copies', () => {
    expect(normalizeLongitude(290.1)).toBeCloseTo(-69.9);
    expect(normalizeLongitude(-429.9)).toBeCloseTo(-69.9);
  });
});
