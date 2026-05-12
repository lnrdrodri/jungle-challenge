import { describe, it, expect, beforeEach, mock } from 'bun:test';
import { CrashRoundUseCase } from '../../../src/application/use-cases/crash-round.use-case';
import type { IRoundRepository } from '../../../src/domain/repositories/round.repository';
import { Round } from '../../../src/domain/round.aggregate';
import { RoundPhase } from '../../../src/domain/round.phase';
import { ProvablyFair } from '../../../src/domain/provably-fair';

function makeRunningRound(): Round {
  return Round.reconstitute({
    id: 'round-1',
    roundNumber: 1,
    phase: RoundPhase.RUNNING,
    serverSeed: 'seed-value',
    serverSeedHash: ProvablyFair.hashServerSeed('seed-value'),
    crashPoint: 250,
    bettingEndsAt: new Date(),
    startedAt: new Date(),
    crashedAt: null,
    createdAt: new Date(),
    bets: [],
  });
}

describe('CrashRoundUseCase', () => {
  let roundRepo: IRoundRepository;
  let useCase: CrashRoundUseCase;

  beforeEach(() => {
    roundRepo = {
      findCurrent: mock(() => Promise.resolve(null)),
      findById: mock(() => Promise.resolve(makeRunningRound())),
      getNextRoundNumber: mock(() => Promise.resolve(1)),
      save: mock(() => Promise.resolve()),
    } satisfies IRoundRepository;

    useCase = new CrashRoundUseCase(roundRepo as any);
  });

  it('crashes the round, saves, and returns roundId, crashPoint, serverSeed', async () => {
    const result = await useCase.execute({ roundId: 'round-1' });

    expect(result.roundId).toBe('round-1');
    expect(result.crashPoint).toBe(250);
    expect(result.serverSeed).toBe('seed-value');
    expect(roundRepo.save).toHaveBeenCalledTimes(1);
  });

  it('throws when round is not found', async () => {
    (roundRepo.findById as ReturnType<typeof mock>).mockImplementation(() => Promise.resolve(null));
    await expect(useCase.execute({ roundId: 'round-1' })).rejects.toThrow();
  });
});
