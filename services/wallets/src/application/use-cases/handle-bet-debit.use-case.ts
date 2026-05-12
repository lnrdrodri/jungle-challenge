import { Inject, Injectable, Logger } from '@nestjs/common';
import type { IWalletRepository } from '../../domain/repositories/wallet.repository';
import type { IMessagePublisher } from '../ports/message-publisher.port';
import { WALLET_REPOSITORY, MESSAGE_PUBLISHER } from '../../infrastructure/injection-tokens';

export interface BetDebitInput {
  betId: string;
  roundId: string;
  playerId: string;
  amount: bigint;
}

@Injectable()
export class HandleBetDebitUseCase {
  private readonly logger = new Logger(HandleBetDebitUseCase.name);

  constructor(
    @Inject(WALLET_REPOSITORY) private readonly walletRepo: IWalletRepository,
    @Inject(MESSAGE_PUBLISHER) private readonly publisher: IMessagePublisher,
  ) {}

  async execute(input: BetDebitInput): Promise<void> {
    const wallet = await this.walletRepo.findByPlayerId(input.playerId);

    if (!wallet) {
      this.logger.warn(`Wallet not found for player ${input.playerId}, bet ${input.betId}`);
      await this.publisher.publish('games.bet.debit.result', {
        betId: input.betId,
        roundId: input.roundId,
        success: false,
      });
      return;
    }

    let success = true;
    try {
      wallet.debit(input.amount);
      await this.walletRepo.save(wallet, input.betId, 'BET_DEBIT');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      if (message === 'Insufficient balance') {
        success = false;
        this.logger.warn(`Insufficient balance for player ${input.playerId}, bet ${input.betId}`);
      } else if (message === 'Duplicate transaction') {
        this.logger.warn(`Duplicate bet debit ignored: ${input.betId}`);
        return;
      } else {
        throw err;
      }
    }

    await this.publisher.publish('games.bet.debit.result', {
      betId: input.betId,
      roundId: input.roundId,
      success,
    });
  }
}
