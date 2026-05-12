import { Inject, Injectable } from '@nestjs/common';
import type { IRoundRepository } from '../../domain/repositories/round.repository';
import { ROUND_REPOSITORY } from '../../infrastructure/injection-tokens';

interface StartRunningOutput {
  roundId: string;
  startedAt: Date;
  crashPoint: number;
}

@Injectable()
export class StartRunningUseCase {
  constructor(
    @Inject(ROUND_REPOSITORY) private readonly roundRepository: IRoundRepository,
  ) {}

  async execute(): Promise<StartRunningOutput> {
    const round = await this.roundRepository.findCurrent();
    if (round === null) {
      throw new Error('No active round in BETTING phase.');
    }

    round.startRunning();
    await this.roundRepository.save(round);

    return {
      roundId: round.id,
      startedAt: round.startedAt!,
      crashPoint: round.crashPoint,
    };
  }
}
