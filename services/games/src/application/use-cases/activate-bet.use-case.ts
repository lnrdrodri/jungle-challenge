import { Inject, Injectable } from '@nestjs/common';
import type { IRoundRepository } from '../../domain/repositories/round.repository';
import { ROUND_REPOSITORY } from '../../infrastructure/injection-tokens';

interface ActivateBetInput {
  betId: string;
  roundId: string;
}

@Injectable()
export class ActivateBetUseCase {
  constructor(
    @Inject(ROUND_REPOSITORY) private readonly roundRepository: IRoundRepository,
  ) {}

  async execute(input: ActivateBetInput): Promise<void> {
    const round = await this.roundRepository.findById(input.roundId);
    if (round === null) {
      throw new Error(`Round ${input.roundId} not found.`);
    }

    round.activateBet(input.betId);
    await this.roundRepository.save(round);
  }
}
