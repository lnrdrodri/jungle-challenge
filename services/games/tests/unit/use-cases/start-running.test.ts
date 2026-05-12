import { describe, it, expect, beforeEach, mock } from 'bun:test';
import { StartRunningUseCase } from '../../../src/application/use-cases/start-running.use-case';
import type { IRoundRepository } from '../../../src/domain/repositories/round.repository';
import { Round } from '../../../src/domain/round.aggregate';
import { RoundPhase } from '../../../src/domain/round.phase';
import { ProvablyFair } from '../../../src/domain/provably-fair';

function makeBettingRound(): Round {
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
    bets: [],
  });
}

describe('StartRunningUseCase', () => {
  let roundRepo: IRoundRepository;
  let useCase: StartRunningUseCase;

  beforeEach(() => {
    roundRepo = {
      findCurrent: mock(() => Promise.resolve(makeBettingRound())),
      findById: mock(() => Promise.resolve(null)),
      getNextRoundNumber: mock(() => Promise.resolve(1)),
      save: mock(() => Promise.resolve()),
    } satisfies IRoundRepository;

    useCase = new StartRunningUseCase(roundRepo as any);
  });

  it('transitions round to RUNNING and returns roundId, startedAt, crashPoint', async () => {
    const result = await useCase.execute();

    expect(result.roundId).toBe('round-1');
    expect(result.startedAt).toBeInstanceOf(Date);
    expect(result.crashPoint).toBe(200);
    expect(roundRepo.save).toHaveBeenCalledTimes(1);
  });

  it('throws when there is no active round', async () => {
    (roundRepo.findCurrent as ReturnType<typeof mock>).mockImplementation(() => Promise.resolve(null));
    await expect(useCase.execute()).rejects.toThrow();
  });
});
