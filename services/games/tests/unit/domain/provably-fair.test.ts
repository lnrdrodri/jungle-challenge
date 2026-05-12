import { describe, it, expect } from 'bun:test';
import { ProvablyFair } from '../../../src/domain/provably-fair';

describe('ProvablyFair.generateServerSeed', () => {
  it('returns a 64-char hex string', () => {
    const seed = ProvablyFair.generateServerSeed();
    expect(seed).toHaveLength(64);
    expect(/^[0-9a-f]+$/.test(seed)).toBe(true);
  });

  it('produces different values on each call', () => {
    const a = ProvablyFair.generateServerSeed();
    const b = ProvablyFair.generateServerSeed();
    expect(a).not.toBe(b);
  });
});

describe('ProvablyFair.hashServerSeed', () => {
  it('returns a 64-char hex string', () => {
    const hash = ProvablyFair.hashServerSeed('some-seed');
    expect(hash).toHaveLength(64);
  });

  it('is deterministic', () => {
    const seed = 'consistent-seed';
    expect(ProvablyFair.hashServerSeed(seed)).toBe(ProvablyFair.hashServerSeed(seed));
  });

  it('differs for different inputs', () => {
    expect(ProvablyFair.hashServerSeed('seed-a')).not.toBe(ProvablyFair.hashServerSeed('seed-b'));
  });
});

describe('ProvablyFair.computeCrashPoint', () => {
  it('always returns >= 100', () => {
    for (let n = 1; n <= 50; n++) {
      const seed = ProvablyFair.generateServerSeed();
      expect(ProvablyFair.computeCrashPoint(seed, n)).toBeGreaterThanOrEqual(100);
    }
  });

  it('is deterministic for same seed and roundNumber', () => {
    const seed = ProvablyFair.generateServerSeed();
    const cp1 = ProvablyFair.computeCrashPoint(seed, 7);
    const cp2 = ProvablyFair.computeCrashPoint(seed, 7);
    expect(cp1).toBe(cp2);
  });

  it('can differ across round numbers', () => {
    const seed = ProvablyFair.generateServerSeed();
    const results = new Set(
      Array.from({ length: 10 }, (_, i) => ProvablyFair.computeCrashPoint(seed, i + 1)),
    );
    // At least 2 distinct values across 10 rounds
    expect(results.size).toBeGreaterThan(1);
  });
});

describe('ProvablyFair.verify', () => {
  it('returns true for a correct seed / hash / crashPoint triple', () => {
    const seed = ProvablyFair.generateServerSeed();
    const hash = ProvablyFair.hashServerSeed(seed);
    const cp = ProvablyFair.computeCrashPoint(seed, 1);
    expect(ProvablyFair.verify(seed, hash, 1, cp)).toBe(true);
  });

  it('returns false when seed does not match hash', () => {
    const seed = ProvablyFair.generateServerSeed();
    const wrongHash = ProvablyFair.hashServerSeed('wrong-seed');
    const cp = ProvablyFair.computeCrashPoint(seed, 1);
    expect(ProvablyFair.verify(seed, wrongHash, 1, cp)).toBe(false);
  });

  it('returns false when crashPoint is wrong', () => {
    const seed = ProvablyFair.generateServerSeed();
    const hash = ProvablyFair.hashServerSeed(seed);
    const cp = ProvablyFair.computeCrashPoint(seed, 1);
    expect(ProvablyFair.verify(seed, hash, 1, cp + 1)).toBe(false);
  });
});
