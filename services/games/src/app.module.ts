import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { GamesController } from './presentation/controllers/games.controller';
import { PrismaService } from './infrastructure/persistence/prisma.service';
import { PrismaRoundRepository } from './infrastructure/persistence/prisma-round.repository';
import { PrismaBetRepository } from './infrastructure/persistence/prisma-bet.repository';
import { RabbitMQService } from './infrastructure/messaging/rabbitmq.service';
import { GameEventConsumer } from './infrastructure/messaging/game-event.consumer';
import { GameGateway } from './infrastructure/websocket/game.gateway';
import { JwtStrategy } from './infrastructure/auth/jwt.strategy';
import { JwtAuthGuard } from './infrastructure/auth/jwt.guard';
import { ROUND_REPOSITORY, BET_REPOSITORY } from './infrastructure/injection-tokens';
import { MESSAGE_PUBLISHER } from './application/ports/message-publisher.port';
import { PlaceBetUseCase } from './application/use-cases/place-bet.use-case';
import { CashOutUseCase } from './application/use-cases/cash-out.use-case';
import { StartRoundUseCase } from './application/use-cases/start-round.use-case';
import { StartRunningUseCase } from './application/use-cases/start-running.use-case';
import { CrashRoundUseCase } from './application/use-cases/crash-round.use-case';
import { ActivateBetUseCase } from './application/use-cases/activate-bet.use-case';
import { CancelBetUseCase } from './application/use-cases/cancel-bet.use-case';
import { RoundOrchestratorService } from './application/round-orchestrator.service';

@Module({
  imports: [PassportModule],
  controllers: [GamesController],
  providers: [
    PrismaService,
    { provide: ROUND_REPOSITORY, useClass: PrismaRoundRepository },
    { provide: BET_REPOSITORY, useClass: PrismaBetRepository },
    { provide: MESSAGE_PUBLISHER, useClass: RabbitMQService },
    RabbitMQService,
    GameEventConsumer,
    GameGateway,
    JwtStrategy,
    JwtAuthGuard,
    PlaceBetUseCase,
    CashOutUseCase,
    StartRoundUseCase,
    StartRunningUseCase,
    CrashRoundUseCase,
    ActivateBetUseCase,
    CancelBetUseCase,
    RoundOrchestratorService,
  ],
})
export class AppModule {}
