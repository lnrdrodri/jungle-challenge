import { describe, it, expect, beforeEach } from 'bun:test';
import { Round } from '../../../src/domain/round.aggregate';
import { RoundPhase } from '../../../src/domain/round.phase';
import { BetStatus } from '../../../src/domain/bet.status';
import { ProvablyFair } from '../../../src/domain/provably-fair';
import { RoundStartedEvent } from '../../../src/domain/events/round-started.event';
import { RoundCrashedEvent } from '../../../src/domain/events/round-crashed.event';
import { BetPlacedEvent } from '../../../src/domain/events/bet-placed.event';

function makeRound(phase = RoundPhase.BETTING): Round {
  return Round.reconstitute({
    id: 'round-1',
    roundNumber: 1,
    phase,
    serverSeed: 'test-seed-hex',
    serverSeedHash: ProvablyFair.hashServerSeed('test-seed-hex'),
    crashPoint: 150,
    bettingEndsAt: new Date(Date.now() + 10000),
    startedAt: phase !== RoundPhase.BETTING ? new Date() : null,
    crashedAt: null,
    createdAt: new Date(),
    bets: [],
  });
}

describe('Round.create', () => {
  it('starts in BETTING phase', () => {
    const round = Round.create({ id: 'r1', roundNumber: 1, bettingEndsAt: new Date() });
    expect(round.phase).toBe(RoundPhase.BETTING);
  });

  it('serverSeedHash is SHA-256 of the seed', () => {
    const round = Round.create({ id: 'r1', roundNumber: 1, bettingEndsAt: new Date() });
    expect(round.serverSeedHash).toHaveLength(64);
    expect(round.crashPoint).toBeGreaterThanOrEqual(100);
  });

  it('emits RoundStartedEvent', () => {
    const round = Round.create({ id: 'r1', roundNumber: 1, bettingEndsAt: new Date() });
    expect(round.domainEvents.some((e) => e instanceof RoundStartedEvent)).toBe(true);
  });
});

describe('Round.placeBet', () => {
  let round: Round;

  beforeEach(() => {
    round = makeRound(RoundPhase.BETTING);
  });

  it('creates a bet in PENDING_WALLET status', () => {
    const bet = round.placeBet({ playerId: 'p1', playerUsername: 'alice', amount: 500n });
    expect(bet.status).toBe(BetStatus.PENDING_WALLET);
    expect(bet.amount).toBe(500n);
  });

  it('throws when phase is not BETTING', () => {
    const runningRound = makeRound(RoundPhase.RUNNING);
    expect(() =>
      runningRound.placeBet({ playerId: 'p1', playerUsername: 'alice', amount: 500n }),
    ).toThrow();
  });

  it('throws when same player bets twice', () => {
    round.placeBet({ playerId: 'p1', playerUsername: 'alice', amount: 500n });
    expect(() =>
      round.placeBet({ playerId: 'p1', playerUsername: 'alice', amount: 500n }),
    ).toThrow();
  });

  it('emits BetPlacedEvent', () => {
    round.placeBet({ playerId: 'p1', playerUsername: 'alice', amount: 500n });
    expect(round.domainEvents.some((e) => e instanceof BetPlacedEvent)).toBe(true);
  });
});

describe('Round.activateBet', () => {
  it('transitions bet to ACTIVE', () => {
    const round = makeRound(RoundPhase.BETTING);
    const bet = round.placeBet({ playerId: 'p1', playerUsername: 'alice', amount: 500n });
    round.activateBet(bet.id);
    expect(round.bets[0].status).toBe(BetStatus.ACTIVE);
  });

  it('throws for unknown betId', () => {
    const round = makeRound(RoundPhase.BETTING);
    expect(() => round.activateBet('no-such-id')).toThrow();
  });
});

describe('Round.cancelBet', () => {
  it('transitions bet to CANCELLED', () => {
    const round = makeRound(RoundPhase.BETTING);
    const bet = round.placeBet({ playerId: 'p1', playerUsername: 'alice', amount: 500n });
    round.cancelBet(bet.id);
    expect(round.bets[0].status).toBe(BetStatus.CANCELLED);
  });
});

describe('Round.startRunning', () => {
  it('transitions to RUNNING phase', () => {
    const round = makeRound(RoundPhase.BETTING);
    round.startRunning();
    expect(round.phase).toBe(RoundPhase.RUNNING);
    expect(round.startedAt).toBeInstanceOf(Date);
  });

  it('throws when not in BETTING phase', () => {
    const round = makeRound(RoundPhase.RUNNING);
    expect(() => round.startRunning()).toThrow();
  });
});

describe('Round.cashOut', () => {
  it('computes payout correctly and returns the bet', () => {
    const round = makeRound(RoundPhase.RUNNING);
    // Reconstitute with an ACTIVE bet
    const roundWithBet = Round.reconstitute({
      id: 'round-1',
      roundNumber: 1,
      phase: RoundPhase.RUNNING,
      serverSeed: 'test-seed-hex',
      serverSeedHash: ProvablyFair.hashServerSeed('test-seed-hex'),
      crashPoint: 300,
      bettingEndsAt: new Date(),
      startedAt: new Date(),
      crashedAt: null,
      createdAt: new Date(),
      bets: [
        {
          id: 'bet-1',
          roundId: 'round-1',
          playerId: 'p1',
          playerUsername: 'alice',
          amount: 1000n,
          status: BetStatus.ACTIVE,
          cashoutMultiplier: null,
          payout: null,
          createdAt: new Date(),
        },
      ],
    });

    const bet = roundWithBet.cashOut('p1', 150);
    // payout = (1000n * 150n) / 100n = 1500n
    expect(bet.payout).toBe(1500n);
    expect(bet.status).toBe(BetStatus.CASHED_OUT);
  });

  it('throws when not in RUNNING phase', () => {
    const round = makeRound(RoundPhase.BETTING);
    expect(() => round.cashOut('p1', 150)).toThrow();
  });

  it('throws when player has no active bet', () => {
    const round = makeRound(RoundPhase.RUNNING);
    expect(() => round.cashOut('p1', 150)).toThrow();
  });
});

describe('Round.crash', () => {
  it('transitions to CRASHED and marks ACTIVE bets as LOST', () => {
    const round = Round.reconstitute({
      id: 'round-1',
      roundNumber: 1,
      phase: RoundPhase.RUNNING,
      serverSeed: 'test-seed-hex',
      serverSeedHash: ProvablyFair.hashServerSeed('test-seed-hex'),
      crashPoint: 150,
      bettingEndsAt: new Date(),
      startedAt: new Date(),
      crashedAt: null,
      createdAt: new Date(),
      bets: [
        {
          id: 'bet-1',
          roundId: 'round-1',
          playerId: 'p1',
          playerUsername: 'alice',
          amount: 500n,
          status: BetStatus.ACTIVE,
          cashoutMultiplier: null,
          payout: null,
          createdAt: new Date(),
        },
      ],
    });

    round.crash();
    expect(round.phase).toBe(RoundPhase.CRASHED);
    expect(round.bets[0].status).toBe(BetStatus.LOST);
    expect(round.domainEvents.some((e) => e instanceof RoundCrashedEvent)).toBe(true);
  });

  it('throws when not in RUNNING phase', () => {
    const round = makeRound(RoundPhase.BETTING);
    expect(() => round.crash()).toThrow();
  });
});
