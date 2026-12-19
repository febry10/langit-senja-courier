// The world: a seeded archipelago at dusk. Rings snake along a courier route
// over the islands, each leg ending in a golden delivery ring, and the route
// finishes at a runway on the home island. Everything is placed from the seed,
// so the same seed always builds the same islands, rings and clouds.
import { MISSION } from './config.js';
import { range } from './random.js';

const ISLAND_NAMES = [
  'Pulau Senja', 'Pulau Karang', 'Pulau Ombak', 'Pulau Pelangi',
  'Pulau Angin', 'Pulau Mentari', 'Pulau Bintang', 'Pulau Nelayan',
  'Pulau Kelapa', 'Pulau Pasir', 'Pulau Terumbu', 'Pulau Damai',
];

export function createWorld(random) {
  const rings = [];
  const totalRings = MISSION.legs * MISSION.ringsPerLeg;
  for (let i = 0; i < totalRings; i += 1) {
    const z = MISSION.firstRingZ + i * MISSION.ringSpacing + range(random, -30, 30);
    // The route eases in: the first rings sit near the centreline, then the
    // serpentine opens up, so the plane can always make the next turn.
    const ease = Math.min(1, z / 1500);
    const x = 150 * Math.sin(z * 0.0016 + 0.7) * ease + range(random, -10, 10);
    const y = 105 + 55 * Math.sin(z * 0.0011 + 2.1) + range(random, -8, 8);
    const leg = Math.floor(i / MISSION.ringsPerLeg);
    const delivery = (i + 1) % MISSION.ringsPerLeg === 0;
    rings.push({
      index: i,
      leg,
      delivery,
      x,
      y: Math.max(48, Math.min(215, y)),
      z,
      radius: MISSION.ringRadius,
      passed: false,
      name: ISLAND_NAMES[leg * 4 + (i % 4)] ?? `Pulau ${i + 1}`,
    });
  }

  // Islands: a scatter of green-topped islets along the route, kept clear of the
  // ring line so the rings themselves are always flyable.
  const islands = [];
  for (let i = 0; i < 30; i += 1) {
    const z = range(random, 250, MISSION.runwayZ + 350);
    const side = random() < 0.5 ? -1 : 1;
    const x = side * range(random, 300, 780) + range(random, -60, 60);
    const radius = range(random, 42, 165);
    islands.push({
      x,
      z,
      radius,
      height: range(random, 12, 58) * (radius / 110),
      palms: Math.floor(range(random, 0, 6)),
      seed: random(),
      name: ISLAND_NAMES[i % ISLAND_NAMES.length],
    });
  }
  // The home island, big and flat, holding the runway the route ends on.
  islands.push({
    x: 0, z: MISSION.runwayZ + 260, radius: 360, height: 24,
    palms: 10, seed: 0.5, name: 'Pulau Rumah', home: true,
  });

  // The runway: a lit strip on the home island, pointing along the route.
  const runway = {
    x: 0,
    z: MISSION.runwayZ,
    length: 420,
    width: 26,
  };

  // Clouds drift high over the sea, lit amber on the sun side.
  const clouds = [];
  for (let i = 0; i < 46; i += 1) {
    clouds.push({
      x: range(random, -950, 950),
      y: range(random, 190, 400),
      z: range(random, 150, MISSION.runwayZ + 600),
      size: range(random, 40, 150),
      puffs: Math.floor(range(random, 3, 6)),
      seed: random(),
    });
  }

  // The low sun sits ahead and to the right of the route, so the sea glitters
  // along the pilot's line of sight.
  const sun = { azimuth: 0.42, elevation: 0.10 };

  return { rings, islands, runway, clouds, sun, totalRings };
}

/** The next ring the pilot must fly through, or null when the route is done. */
export function nextRing(world) {
  for (const ring of world.rings) {
    if (!ring.passed) return ring;
  }
  return null;
}

/** Reset every ring to unflown (a fresh attempt). */
export function resetWorld(world) {
  for (const ring of world.rings) ring.passed = false;
}
