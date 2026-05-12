import { describe, it, expect, beforeEach, mock } from 'bun:test';
import { ActivateBetUseCase } from '../../../src/application/use-cases/activate-bet.use-case';
import type { IRoundRepository } from '../../../src/domain/repositories/round.repository';
import { Round } from '../../../src/domain/round.aggregate';
import { RoundPhase } from '../../../src/domain/round.phase';
import { BetStatus } from '../../../src/domain/bet.status';
import { ProvablyFair } from '../../../src/domain/provably-fair';

function makeRoundWithPendingBet(): Round {
  return Round.reconstitute({
    id: 'round-1',
    roundNumber: 1,
    phase: RoundPhase.BETTING,
    serverSeed: 'seed',
    serverSeedHash: ProvablyFair.hashServerSeed('seed'),
    crashPoint: 200,
    bettingEndsAt: new Date(Date.now() + 10000),
    startedAt: null,
    crashedAt: null,
    createdAt: new Date(),
    bets: [
      {
        id: 'bet-1',
        roundId: 'round-1',
        playerId: 'p1',
        playerUsername: 'alice',
        amount: 500n,
        status: BetStatus.PENDING_WALLET,
        cashoutMultiplier: null,
        payout: null,
        createdAt: new Date(),
      },
    ],
  });
}

describe('ActivateBetUseCase', () => {
  let roundRepo: IRoundRepository;
  let useCase: ActivateBetUseCase;

  beforeEach(() => {
    roundRepo = {
      findCurrent: mock(() => Promise.resolve(null)),
      findById: mock(() => Promise.resolve(makeRoundWithPendingBet())),
      getNextRoundNumber: mock(() => Promise.resolve(1)),
      save: mock(() => Promise.resolve()),
    } satisfies IRoundRepository;

    useCase = new ActivateBetUseCase(roundRepo as any);
  });

  it('activates the bet and saves', async () => {
    await useCase.execute({ betId: 'bet-1', roundId: 'round-1' });
    expect(roundRepo.save).toHaveBeenCalledTimes(1);

    const savedRound = (roundRepo.save as ReturnType<typeof mock>).mock.calls[0][0] as Round;
    expect(savedRound.bets[0].status).toBe(BetStatus.ACTIVE);
  });

  it('throws when round is not found', async () => {
    (roundRepo.findById as ReturnType<typeof mock>).mockImplementation(() => Promise.resolve(null));
    await expect(useCase.execute({ betId: 'bet-1', roundId: 'round-1' })).rejects.toThrow();
  });
});
