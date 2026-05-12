import { Inject, Injectable, Logger } from '@nestjs/common';
import type { IWalletRepository } from '../../domain/repositories/wallet.repository';
import { WALLET_REPOSITORY } from '../../infrastructure/injection-tokens';

export interface CashoutCreditInput {
  betId: string;
  playerId: string;
  amount: bigint;
}

@Injectable()
export class HandleCashoutCreditUseCase {
  private readonly logger = new Logger(HandleCashoutCreditUseCase.name);

  constructor(
    @Inject(WALLET_REPOSITORY) private readonly walletRepo: IWalletRepository,
  ) {}

  async execute(input: CashoutCreditInput): Promise<void> {
    const wallet = await this.walletRepo.findByPlayerId(input.playerId);

    if (!wallet) {
      this.logger.warn(`Wallet not found for player ${input.playerId}, bet ${input.betId}`);
      return;
    }

    try {
      wallet.credit(input.amount);
      await this.walletRepo.save(wallet, input.betId, 'CASHOUT_CREDIT');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      if (message === 'Duplicate transaction') {
        this.logger.warn(`Duplicate cashout credit ignored: ${input.betId}`);
        return;
      }
      throw err;
    }
  }
}
