import { describe, it, expect, beforeEach, mock } from 'bun:test';
import { PlaceBetUseCase } from '../../../src/application/use-cases/place-bet.use-case';
import type { IRoundRepository } from '../../../src/domain/repositories/round.repository';
import type { IMessagePublisher } from '../../../src/application/ports/message-publisher.port';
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

describe('PlaceBetUseCase', () => {
  let roundRepo: IRoundRepository;
  let publisher: IMessagePublisher;
  let useCase: PlaceBetUseCase;

  beforeEach(() => {
    roundRepo = {
      findCurrent: mock(() => Promise.resolve(makeBettingRound())),
      findById: mock(() => Promise.resolve(null)),
      getNextRoundNumber: mock(() => Promise.resolve(1)),
      save: mock(() => Promise.resolve()),
    } satisfies IRoundRepository;

    publisher = {
      publish: mock(() => Promise.resolve()),
    } satisfies IMessagePublisher;

    useCase = new PlaceBetUseCase(roundRepo as any, publisher as any);
  });

  it('saves the round and publishes wallet.bet.debit', async () => {
    const result = await useCase.execute({ playerId: 'p1', playerUsername: 'alice', amount: 500n });

    expect(typeof result.betId).toBe('string');
    expect(roundRepo.save).toHaveBeenCalledTimes(1);

    const publishCall = (publisher.publish as ReturnType<typeof mock>).mock.calls[0];
    expect(publishCall[0]).toBe('wallet.bet.debit');
    expect(publishCall[1]).toMatchObject({
      playerId: 'p1',
      amount: '500',
    });
    expect(typeof (publishCall[1] as any).betId).toBe('string');
    expect((publishCall[1] as any).roundId).toBe('round-1');
  });

  it('throws when there is no active round', async () => {
    (roundRepo.findCurrent as ReturnType<typeof mock>).mockImplementation(() => Promise.resolve(null));
    await expect(useCase.execute({ playerId: 'p1', playerUsername: 'alice', amount: 500n })).rejects.toThrow(
      'No active round',
    );
  });
});
