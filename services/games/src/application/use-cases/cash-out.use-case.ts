import { Inject, Injectable } from '@nestjs/common';
import type { IRoundRepository } from '../../domain/repositories/round.repository';
import { type IMessagePublisher, MESSAGE_PUBLISHER } from '../ports/message-publisher.port';
import { ROUND_REPOSITORY } from '../../infrastructure/injection-tokens';

interface CashOutInput {
  playerId: string;
  currentMultiplier: number;
}

interface CashOutOutput {
  betId: string;
  payout: bigint;
  cashoutMultiplier: number;
}

@Injectable()
export class CashOutUseCase {
  constructor(
    @Inject(ROUND_REPOSITORY) private readonly roundRepository: IRoundRepository,
    @Inject(MESSAGE_PUBLISHER) private readonly publisher: IMessagePublisher,
  ) {}

  async execute(input: CashOutInput): Promise<CashOutOutput> {
    const round = await this.roundRepository.findCurrent();
    if (round === null) {
      throw new Error('No active round in RUNNING phase.');
    }

    const bet = round.cashOut(input.playerId, input.currentMultiplier);

    await this.roundRepository.save(round);

    const payout = bet.payout!;
    await this.publisher.publish('wallet.cashout.credit', {
      betId: bet.id,
      playerId: bet.playerId,
      amount: payout.toString(),
    });

    return {
      betId: bet.id,
      payout,
      cashoutMultiplier: bet.cashoutMultiplier!,
    };
  }
}
