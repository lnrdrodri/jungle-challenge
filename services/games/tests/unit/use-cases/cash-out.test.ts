import { describe, it, expect, beforeEach, mock } from 'bun:test';
import { CashOutUseCase } from '../../../src/application/use-cases/cash-out.use-case';
import type { IRoundRepository } from '../../../src/domain/repositories/round.repository';
import type { IMessagePublisher } from '../../../src/application/ports/message-publisher.port';
import { Round } from '../../../src/domain/round.aggregate';
import { RoundPhase } from '../../../src/domain/round.phase';
import { BetStatus } from '../../../src/domain/bet.status';
import { ProvablyFair } from '../../../src/domain/provably-fair';

function makeRunningRoundWithActiveBet(): Round {
  return Round.reconstitute({
    id: 'round-1',
    roundNumber: 1,
    phase: RoundPhase.RUNNING,
    serverSeed: 'seed',
    serverSeedHash: ProvablyFair.hashServerSeed('seed'),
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
}

describe('CashOutUseCase', () => {
  let roundRepo: IRoundRepository;
  let publisher: IMessagePublisher;
  let useCase: CashOutUseCase;

  beforeEach(() => {
    roundRepo = {
      findCurrent: mock(() => Promise.resolve(makeRunningRoundWithActiveBet())),
      findById: mock(() => Promise.resolve(null)),
      getNextRoundNumber: mock(() => Promise.resolve(1)),
      save: mock(() => Promise.resolve()),
    } satisfies IRoundRepository;

    publisher = {
      publish: mock(() => Promise.resolve()),
    } satisfies IMessagePublisher;

    useCase = new CashOutUseCase(roundRepo as any, publisher as any);
  });

  it('saves the round and publishes wallet.cashout.credit', async () => {
    const result = await useCase.execute({ playerId: 'p1', currentMultiplier: 150 });

    expect(result.betId).toBe('bet-1');
    // payout = (1000n * 150n) / 100n = 1500n
    expect(result.payout).toBe(1500n);
    expect(roundRepo.save).toHaveBeenCalledTimes(1);

    const publishCall = (publisher.publish as ReturnType<typeof mock>).mock.calls[0];
    expect(publishCall[0]).toBe('wallet.cashout.credit');
    expect(publishCall[1]).toMatchObject({
      betId: 'bet-1',
      playerId: 'p1',
      amount: '1500',
    });
  });

  it('throws when there is no active round', async () => {
    (roundRepo.findCurrent as ReturnType<typeof mock>).mockImplementation(() => Promise.resolve(null));
    await expect(useCase.execute({ playerId: 'p1', currentMultiplier: 150 })).rejects.toThrow(
      'No active round in RUNNING phase',
    );
  });
});
