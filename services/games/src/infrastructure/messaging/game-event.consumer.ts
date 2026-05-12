import { Injectable, OnModuleInit } from '@nestjs/common';
import { RabbitMQService } from './rabbitmq.service';
import { ActivateBetUseCase } from '../../application/use-cases/activate-bet.use-case';
import { CancelBetUseCase } from '../../application/use-cases/cancel-bet.use-case';

interface DebitResultMessage {
  betId: string;
  roundId: string;
  success: boolean;
}

@Injectable()
export class GameEventConsumer implements OnModuleInit {
  constructor(
    private readonly rabbitMQ: RabbitMQService,
    private readonly activateBetUseCase: ActivateBetUseCase,
    private readonly cancelBetUseCase: CancelBetUseCase,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.rabbitMQ.consume('games.bet.debit.result', async (msg) => {
      const { betId, roundId, success } = msg as unknown as DebitResultMessage;
      if (success) {
        await this.activateBetUseCase.execute({ betId, roundId });
      } else {
        await this.cancelBetUseCase.execute({ betId, roundId });
      }
    });
  }
}
