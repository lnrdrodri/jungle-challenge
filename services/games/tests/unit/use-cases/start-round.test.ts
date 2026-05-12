import { describe, it, expect, beforeEach, mock } from 'bun:test';
import { StartRoundUseCase } from '../../../src/application/use-cases/start-round.use-case';
import type { IRoundRepository } from '../../../src/domain/repositories/round.repository';

describe('StartRoundUseCase', () => {
  let roundRepo: IRoundRepository;
  let useCase: StartRoundUseCase;

  beforeEach(() => {
    roundRepo = {
      findCurrent: mock(() => Promise.resolve(null)),
      findById: mock(() => Promise.resolve(null)),
      getNextRoundNumber: mock(() => Promise.resolve(5)),
      save: mock(() => Promise.resolve()),
    } satisfies IRoundRepository;

    useCase = new StartRoundUseCase(roundRepo as any);
  });

  it('calls getNextRoundNumber, creates round, saves', async () => {
    const bettingDurationMs = 10_000;
    const before = Date.now();
    const result = await useCase.execute({ bettingDurationMs });
    const after = Date.now();

    expect(roundRepo.getNextRoundNumber).toHaveBeenCalledTimes(1);
    expect(roundRepo.save).toHaveBeenCalledTimes(1);
    expect(result.roundNumber).toBe(5);
  });

  it('returns roundId, roundNumber, serverSeedHash, crashPoint, bettingEndsAt', async () => {
    const bettingDurationMs = 10_000;
    const before = Date.now();
    const result = await useCase.execute({ bettingDurationMs });
    const after = Date.now();

    expect(typeof result.roundId).toBe('string');
    expect(result.roundNumber).toBe(5);
    expect(result.serverSeedHash).toHaveLength(64);
    expect(result.crashPoint).toBeGreaterThanOrEqual(100);
    const endsAtMs = result.bettingEndsAt.getTime();
    expect(endsAtMs).toBeGreaterThanOrEqual(before + bettingDurationMs - 200);
    expect(endsAtMs).toBeLessThanOrEqual(after + bettingDurationMs + 200);
  });
});
