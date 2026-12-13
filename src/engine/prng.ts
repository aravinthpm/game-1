/**
 * Deterministic 32-bit FNV-1a string hash -> unsigned 32-bit integer seed.
 */
export function hashSeed(seed: string): number {
  const normalized = seed.trim() || 'SC-2026-ALPHA';
  let h = 2166136261 >>> 0;
  for (let i = 0; i < normalized.length; i++) {
    h ^= normalized.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Deterministic mulberry32 PRNG returning floats in [0, 1).
 */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Inclusive random integer in [min, max].
 */
export function randInt(rng: () => number, min: number, max: number): number {
  return Math.floor(rng() * (max - min + 1)) + min;
}

/**
 * Box-Muller normal noise N(mean, sd).
 */
export function normalNoise(rng: () => number, mean = 0, sd = 1): number {
  let u1 = rng();
  let u2 = rng();
  // Avoid log(0)
  while (u1 <= 1e-12) {
    u1 = rng();
  }
  const z0 = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
  return mean + z0 * sd;
}

const SEED_ADJECTIVES = ['ALPHA', 'DELTA', 'SIGMA', 'OMEGA', 'APEX', 'NOVA', 'PULSE', 'CREST'];

export function generateRandomSeedCode(): string {
  const year = 2026;
  const tag = SEED_ADJECTIVES[Math.floor(Math.random() * SEED_ADJECTIVES.length)];
  const num = Math.floor(100 + Math.random() * 900);
  return `SC-${year}-${tag}-${num}`;
}
