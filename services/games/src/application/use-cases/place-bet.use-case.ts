import { Inject, Injectable } from '@nestjs/common';
import type { IRoundRepository } from '../../domain/repositories/round.repository';
import { type IMessagePublisher, MESSAGE_PUBLISHER } from '../ports/message-publisher.port';
import { ROUND_REPOSITORY } from '../../infrastructure/injection-tokens';

interface PlaceBetInput {
  playerId: string;
  playerUsername: string;
  amount: bigint;
}

interface PlaceBetOutput {
  betId: string;
}

@Injectable()
export class PlaceBetUseCase {
  constructor(
    @Inject(ROUND_REPOSITORY) private readonly roundRepository: IRoundRepository,
    @Inject(MESSAGE_PUBLISHER) private readonly publisher: IMessagePublisher,
  ) {}

  async execute(input: PlaceBetInput): Promise<PlaceBetOutput> {
    const round = await this.roundRepository.findCurrent();
    if (round === null) {
      throw new Error('No active round in BETTING phase.');
    }

    const bet = round.placeBet({
      playerId: input.playerId,
      playerUsername: input.playerUsername,
      amount: input.amount,
    });

    await this.roundRepository.save(round);

    await this.publisher.publish('wallet.bet.debit', {
      betId: bet.id,
      roundId: round.id,
      playerId: bet.playerId,
      amount: bet.amount.toString(),
    });

    return { betId: bet.id };
  }
}
