const MINUTES_PER_DEGREE = 60;
const MINUTES_DECIMALS = 4;

// Splits |value| into its integer digits and the exact decimal digits as written,
// so the minutes are computed from the same digits the user sees.
const splitDecimal = (value) => {
  const text = String(value);
  // Very small/large numbers use exponent notation ("1e-7"); expand them first.
  const plain = text.includes('e') ? value.toFixed(20) : text;
  const [integer, fraction = '0'] = plain.split('.');
  return { integer: Number(integer), fraction: Number(`0.${fraction}`) };
};

// Converts decimal degrees into the degrees+minutes format used by the P29 command:
// -69.912345 -> "-6954.7407"
const coordinatesFormatConverter = (coordinate) => {
  const value = Number(coordinate);
  if (!Number.isFinite(value)) {
    throw new TypeError(`Invalid coordinate: ${coordinate}`);
  }

  const sign = value < 0 ? '-' : '';
  let { integer: degrees, fraction } = splitDecimal(Math.abs(value));
  let minutes = (fraction * MINUTES_PER_DEGREE).toFixed(MINUTES_DECIMALS);

  // Rounding can produce "60.0000": carry it into the degrees
  if (Number(minutes) >= MINUTES_PER_DEGREE) {
    degrees += 1;
    minutes = (0).toFixed(MINUTES_DECIMALS);
  }

  const paddedMinutes = Number(minutes) < 10 ? `0${minutes}` : minutes;
  return `${sign}${degrees}${paddedMinutes}`;
};

// Leaflet returns unwrapped longitudes (e.g. 290.5) when drawing on another world copy
const normalizeLongitude = (lng) => ((((lng + 180) % 360) + 360) % 360) - 180;

export { coordinatesFormatConverter, normalizeLongitude };
