import { Inject, Injectable } from '@nestjs/common';
import type { IRoundRepository } from '../../domain/repositories/round.repository';
import { ROUND_REPOSITORY } from '../../infrastructure/injection-tokens';

interface CrashRoundInput {
  roundId: string;
}

interface CrashRoundOutput {
  roundId: string;
  crashPoint: number;
  serverSeed: string;
}

@Injectable()
export class CrashRoundUseCase {
  constructor(
    @Inject(ROUND_REPOSITORY) private readonly roundRepository: IRoundRepository,
  ) {}

  async execute(input: CrashRoundInput): Promise<CrashRoundOutput> {
    const round = await this.roundRepository.findById(input.roundId);
    if (round === null) {
      throw new Error(`Round ${input.roundId} not found.`);
    }

    round.crash();
    await this.roundRepository.save(round);

    return {
      roundId: round.id,
      crashPoint: round.crashPoint,
      serverSeed: round.serverSeed!,
    };
  }
}
