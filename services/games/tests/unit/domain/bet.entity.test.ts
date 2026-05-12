import { describe, it, expect, beforeEach } from 'bun:test';
import { Bet } from '../../../src/domain/bet.entity';
import { BetStatus } from '../../../src/domain/bet.status';
import { BetPlacedEvent } from '../../../src/domain/events/bet-placed.event';
import { BetActivatedEvent } from '../../../src/domain/events/bet-activated.event';
import { BetCancelledEvent } from '../../../src/domain/events/bet-cancelled.event';
import { PlayerCashedOutEvent } from '../../../src/domain/events/player-cashed-out.event';

function makePendingBet(amount = 500n): Bet {
  return Bet.create({ id: 'bet-1', roundId: 'round-1', playerId: 'p1', playerUsername: 'alice', amount });
}

function makeActiveBet(): Bet {
  return Bet.reconstitute({
    id: 'bet-1',
    roundId: 'round-1',
    playerId: 'p1',
    playerUsername: 'alice',
    amount: 1000n,
    status: BetStatus.ACTIVE,
    cashoutMultiplier: null,
    payout: null,
    createdAt: new Date(),
  });
}

describe('Bet.create', () => {
  it('creates bet with PENDING_WALLET status', () => {
    const bet = makePendingBet();
    expect(bet.status).toBe(BetStatus.PENDING_WALLET);
    expect(bet.amount).toBe(500n);
    expect(bet.payout).toBeNull();
  });

  it('throws when amount is below minimum (< 100)', () => {
    expect(() => makePendingBet(99n)).toThrow();
  });

  it('throws when amount is above maximum (> 100000)', () => {
    expect(() => makePendingBet(100001n)).toThrow();
  });

  it('emits BetPlacedEvent', () => {
    const bet = makePendingBet();
    expect(bet.domainEvents.some((e) => e instanceof BetPlacedEvent)).toBe(true);
  });
});

describe('Bet.activate', () => {
  it('transitions PENDING_WALLET → ACTIVE', () => {
    const bet = makePendingBet();
    bet.activate();
    expect(bet.status).toBe(BetStatus.ACTIVE);
  });

  it('emits BetActivatedEvent', () => {
    const bet = makePendingBet();
    bet.clearEvents();
    bet.activate();
    expect(bet.domainEvents.some((e) => e instanceof BetActivatedEvent)).toBe(true);
  });

  it('throws when not PENDING_WALLET', () => {
    const bet = makeActiveBet();
    expect(() => bet.activate()).toThrow();
  });
});

describe('Bet.cancel', () => {
  it('transitions PENDING_WALLET → CANCELLED', () => {
    const bet = makePendingBet();
    bet.cancel();
    expect(bet.status).toBe(BetStatus.CANCELLED);
  });

  it('emits BetCancelledEvent', () => {
    const bet = makePendingBet();
    bet.clearEvents();
    bet.cancel();
    expect(bet.domainEvents.some((e) => e instanceof BetCancelledEvent)).toBe(true);
  });

  it('throws when not PENDING_WALLET', () => {
    const bet = makeActiveBet();
    expect(() => bet.cancel()).toThrow();
  });
});

describe('Bet.cashOut', () => {
  it('computes payout = (amount * multiplier) / 100', () => {
    const bet = makeActiveBet();
    bet.cashOut(150);
    // (1000n * 150n) / 100n = 1500n
    expect(bet.payout).toBe(1500n);
    expect(bet.status).toBe(BetStatus.CASHED_OUT);
    expect(bet.cashoutMultiplier).toBe(150);
  });

  it('emits PlayerCashedOutEvent', () => {
    const bet = makeActiveBet();
    bet.cashOut(200);
    expect(bet.domainEvents.some((e) => e instanceof PlayerCashedOutEvent)).toBe(true);
  });

  it('throws when not ACTIVE', () => {
    const bet = makePendingBet();
    expect(() => bet.cashOut(150)).toThrow();
  });
});

describe('Bet.markLost', () => {
  it('transitions ACTIVE → LOST', () => {
    const bet = makeActiveBet();
    bet.markLost();
    expect(bet.status).toBe(BetStatus.LOST);
  });

  it('throws when not ACTIVE', () => {
    const bet = makePendingBet();
    expect(() => bet.markLost()).toThrow();
  });
});
