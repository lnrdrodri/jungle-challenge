import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { RabbitMQService } from './rabbitmq.service';
import { HandleBetDebitUseCase } from '../../application/use-cases/handle-bet-debit.use-case';
import { HandleCashoutCreditUseCase } from '../../application/use-cases/handle-cashout-credit.use-case';

@Injectable()
export class WalletEventConsumer implements OnModuleInit {
  private readonly logger = new Logger(WalletEventConsumer.name);

  constructor(
    private readonly rabbit: RabbitMQService,
    private readonly handleBetDebit: HandleBetDebitUseCase,
    private readonly handleCashoutCredit: HandleCashoutCreditUseCase,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.rabbit.consume('wallet.bet.debit', async (msg) => {
      const { betId, roundId, playerId, amount } = msg as {
        betId: string;
        roundId: string;
        playerId: string;
        amount: string;
      };
      this.logger.log(`Received wallet.bet.debit: betId=${betId}`);
      await this.handleBetDebit.execute({ betId, roundId, playerId, amount: BigInt(amount) });
    });

    await this.rabbit.consume('wallet.cashout.credit', async (msg) => {
      const { betId, playerId, amount } = msg as {
        betId: string;
        playerId: string;
        amount: string;
      };
      this.logger.log(`Received wallet.cashout.credit: betId=${betId}`);
      await this.handleCashoutCredit.execute({ betId, playerId, amount: BigInt(amount) });
    });
  }
}
