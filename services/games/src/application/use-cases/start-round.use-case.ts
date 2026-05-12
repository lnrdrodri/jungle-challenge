import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { Round } from '../../domain/round.aggregate';
import type { IRoundRepository } from '../../domain/repositories/round.repository';
import { ROUND_REPOSITORY } from '../../infrastructure/injection-tokens';

interface StartRoundInput {
  bettingDurationMs: number;
}

interface StartRoundOutput {
  roundId: string;
  roundNumber: number;
  bettingEndsAt: Date;
  serverSeedHash: string;
  crashPoint: number;
}

@Injectable()
export class StartRoundUseCase {
  constructor(
    @Inject(ROUND_REPOSITORY) private readonly roundRepository: IRoundRepository,
  ) {}

  async execute(input: StartRoundInput): Promise<StartRoundOutput> {
    const roundNumber = await this.roundRepository.getNextRoundNumber();
    const bettingEndsAt = new Date(Date.now() + input.bettingDurationMs);

    const round = Round.create({
      id: randomUUID(),
      roundNumber,
      bettingEndsAt,
    });

    await this.roundRepository.save(round);

    return {
      roundId: round.id,
      roundNumber: round.roundNumber,
      bettingEndsAt: round.bettingEndsAt,
      serverSeedHash: round.serverSeedHash,
      crashPoint: round.crashPoint,
    };
  }
}
