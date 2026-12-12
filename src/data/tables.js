/**
 * Table inventory for The Terrace. Prices in INR (minimum spend per table).
 * available: false means the table is already booked for the evening.
 */
export const ZONES = [
  {
    id: 'hall',
    name: 'Dining Hall',
    blurb: 'Warm walnut and reed slats under a 4.2 m ceiling, a few steps from the sea wall.',
  },
  {
    id: 'window',
    name: 'Sea Window',
    blurb: 'Two-seat tub chairs pressed against the full-height glass, facing the water.',
  },
  {
    id: 'lounge',
    name: 'Bar & Lounge',
    blurb: 'Banquette and cane-back armchairs around the ribbed walnut bar.',
  },
  {
    id: 'terrace',
    name: 'Terrace',
    blurb: 'Open-air tables on the stone terrace, sea on three sides.',
  },
  {
    id: 'deck',
    name: 'Sunset Deck',
    blurb: 'The last row before the railing. Best seats for the light going down.',
  },
];

export const TABLES = [
  // Dining Hall — 4-seat round tables
  { id: 'H1', zone: 'hall', x: -2.5, z: -3.0, seats: 4, minSpend: 4500, shape: 'round', available: true },
  { id: 'H2', zone: 'hall', x: 2.0, z: -3.0, seats: 4, minSpend: 4500, shape: 'round', available: true },
  { id: 'H3', zone: 'hall', x: 6.5, z: -3.0, seats: 4, minSpend: 4500, shape: 'round', available: false },
  { id: 'H4', zone: 'hall', x: -2.5, z: 1.2, seats: 4, minSpend: 4500, shape: 'round', available: true },
  { id: 'H5', zone: 'hall', x: 2.0, z: 1.2, seats: 4, minSpend: 4500, shape: 'round', available: true },
  { id: 'H6', zone: 'hall', x: 6.5, z: 1.2, seats: 6, minSpend: 6500, shape: 'round', available: true, takenSeats: [3] },

  // Sea Window — 2-seat tub chairs on the glass
  { id: 'W1', zone: 'window', x: -1.5, z: 6.3, seats: 2, minSpend: 5500, shape: 'square', available: true },
  { id: 'W2', zone: 'window', x: 2.0, z: 6.3, seats: 2, minSpend: 5500, shape: 'square', available: true },
  { id: 'W3', zone: 'window', x: 5.5, z: 6.3, seats: 2, minSpend: 5500, shape: 'square', available: false },

  // Bar & Lounge — low lounge tables
  { id: 'L1', zone: 'lounge', x: -9.5, z: -3.4, seats: 3, minSpend: 3500, shape: 'round', available: true },
  { id: 'L2', zone: 'lounge', x: -9.5, z: 0.6, seats: 3, minSpend: 3500, shape: 'round', available: true },
  { id: 'L3', zone: 'lounge', x: -6.4, z: 3.4, seats: 2, minSpend: 3000, shape: 'round', available: true },
  { id: 'L4', zone: 'lounge', x: -9.6, z: 4.6, seats: 2, minSpend: 3000, shape: 'round', available: false },

  // Terrace — 4-seat round tables
  { id: 'T1', zone: 'terrace', x: -8.0, z: 10.2, seats: 4, minSpend: 6000, shape: 'round', available: true },
  { id: 'T2', zone: 'terrace', x: -4.0, z: 10.2, seats: 4, minSpend: 6000, shape: 'round', available: true },
  { id: 'T3', zone: 'terrace', x: 0.0, z: 10.2, seats: 4, minSpend: 6000, shape: 'round', available: true },
  { id: 'T4', zone: 'terrace', x: 4.0, z: 10.2, seats: 4, minSpend: 6000, shape: 'round', available: false },
  { id: 'T5', zone: 'terrace', x: 8.0, z: 10.2, seats: 4, minSpend: 6000, shape: 'round', available: true },

  // Sunset Deck — 2-seat tables at the railing
  { id: 'D1', zone: 'deck', x: -6.5, z: 13.4, seats: 2, minSpend: 7500, shape: 'round', available: true },
  { id: 'D2', zone: 'deck', x: 0.0, z: 13.4, seats: 2, minSpend: 7500, shape: 'round', available: true },
  { id: 'D3', zone: 'deck', x: 6.5, z: 13.4, seats: 2, minSpend: 7500, shape: 'round', available: false },
];

export const zoneById = (id) => ZONES.find((z) => z.id === id);
export const tableById = (id) => TABLES.find((t) => t.id === id);
export const freeCount = (zoneId) => TABLES.filter((t) => t.zone === zoneId && t.available).length;

export const inr = (n) => '₹' + n.toLocaleString('en-IN');

/** A seat is taken when the whole table is booked, or it is one of the taken seats. */
export const seatTaken = (table, seat) => {
  if (!table) return true;
  if (!table.available) return true;
  return (table.takenSeats || []).includes(seat);
};
