import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { WalletsController } from './presentation/controllers/wallets.controller';
import { PrismaService } from './infrastructure/persistence/prisma.service';
import { PrismaWalletRepository } from './infrastructure/persistence/prisma-wallet.repository';
import { RabbitMQService } from './infrastructure/messaging/rabbitmq.service';
import { WalletEventConsumer } from './infrastructure/messaging/wallet-event.consumer';
import { JwtStrategy } from './infrastructure/auth/jwt.strategy';
import { JwtAuthGuard } from './infrastructure/auth/jwt.guard';
import { WALLET_REPOSITORY, MESSAGE_PUBLISHER } from './infrastructure/injection-tokens';
import { CreateWalletUseCase } from './application/use-cases/create-wallet.use-case';
import { GetWalletUseCase } from './application/use-cases/get-wallet.use-case';
import { HandleBetDebitUseCase } from './application/use-cases/handle-bet-debit.use-case';
import { HandleCashoutCreditUseCase } from './application/use-cases/handle-cashout-credit.use-case';

@Module({
  imports: [PassportModule],
  controllers: [WalletsController],
  providers: [
    PrismaService,
    { provide: WALLET_REPOSITORY, useClass: PrismaWalletRepository },
    { provide: MESSAGE_PUBLISHER, useClass: RabbitMQService },
    RabbitMQService,
    WalletEventConsumer,
    JwtStrategy,
    JwtAuthGuard,
    CreateWalletUseCase,
    GetWalletUseCase,
    HandleBetDebitUseCase,
    HandleCashoutCreditUseCase,
  ],
})
export class AppModule {}
