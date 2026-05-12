import { describe, it, expect } from 'bun:test';
import { Wallet } from '../../../src/domain/wallet.entity';

describe('Wallet.create', () => {
  it('starts with balance 0 and version 0', () => {
    const wallet = Wallet.create({ id: 'w1', playerId: 'p1' });
    expect(wallet.balance).toBe(0n);
    expect(wallet.version).toBe(0);
    expect(wallet.playerId).toBe('p1');
  });
});

describe('Wallet.debit', () => {
  it('decreases balance and increments version', () => {
    const wallet = Wallet.reconstitute({ id: 'w1', playerId: 'p1', balance: 1000n, version: 0, createdAt: new Date() });
    wallet.debit(500n);
    expect(wallet.balance).toBe(500n);
    expect(wallet.version).toBe(1);
  });

  it('throws "Insufficient balance" when amount exceeds balance', () => {
    const wallet = Wallet.reconstitute({ id: 'w1', playerId: 'p1', balance: 100n, version: 0, createdAt: new Date() });
    expect(() => wallet.debit(101n)).toThrow('Insufficient balance');
  });

  it('allows debiting the exact balance', () => {
    const wallet = Wallet.reconstitute({ id: 'w1', playerId: 'p1', balance: 500n, version: 0, createdAt: new Date() });
    wallet.debit(500n);
    expect(wallet.balance).toBe(0n);
  });
});

describe('Wallet.credit', () => {
  it('increases balance and increments version', () => {
    const wallet = Wallet.reconstitute({ id: 'w1', playerId: 'p1', balance: 0n, version: 0, createdAt: new Date() });
    wallet.credit(500n);
    expect(wallet.balance).toBe(500n);
    expect(wallet.version).toBe(1);
  });
});

describe('Wallet debit + credit sequence', () => {
  it('ends with the correct net balance', () => {
    const wallet = Wallet.reconstitute({ id: 'w1', playerId: 'p1', balance: 1000n, version: 2, createdAt: new Date() });
    wallet.debit(300n);
    wallet.credit(150n);
    expect(wallet.balance).toBe(850n);
    expect(wallet.version).toBe(4);
  });
});
