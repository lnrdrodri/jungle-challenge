import { Inject, Injectable } from '@nestjs/common';
import type { IRoundRepository } from '../../domain/repositories/round.repository';
import { ROUND_REPOSITORY } from '../../infrastructure/injection-tokens';

interface CancelBetInput {
  betId: string;
  roundId: string;
}

@Injectable()
export class CancelBetUseCase {
  constructor(
    @Inject(ROUND_REPOSITORY) private readonly roundRepository: IRoundRepository,
  ) {}

  async execute(input: CancelBetInput): Promise<void> {
    const round = await this.roundRepository.findById(input.roundId);
    if (round === null) {
      throw new Error(`Round ${input.roundId} not found.`);
    }

    round.cancelBet(input.betId);
    await this.roundRepository.save(round);
  }
}
