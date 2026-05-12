import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  Param,
  UseGuards,
  Request,
  HttpCode,
  HttpStatus,
  BadRequestException,
  NotFoundException,
  ConflictException,
  Inject,
} from '@nestjs/common';
import { JwtAuthGuard } from '../../infrastructure/auth/jwt.guard';
import { PlaceBetUseCase } from '../../application/use-cases/place-bet.use-case';
import { CashOutUseCase } from '../../application/use-cases/cash-out.use-case';
import { RoundOrchestratorService } from '../../application/round-orchestrator.service';
import { GameGateway } from '../../infrastructure/websocket/game.gateway';
import { PrismaService } from '../../infrastructure/persistence/prisma.service';
import type { IRoundRepository } from '../../domain/repositories/round.repository';
import type { IBetRepository } from '../../domain/repositories/bet.repository';
import { ROUND_REPOSITORY, BET_REPOSITORY } from '../../infrastructure/injection-tokens';
import { PlaceBetDto } from '../dtos/place-bet.dto';
import { RoundPhase } from '../../domain/round.phase';

interface AuthRequest extends Request {
  user: { playerId: string; username: string };
}

function serializeBigInt(value: bigint | null): string | null {
  return value === null ? null : value.toString();
}

@Controller()
export class GamesController {
  constructor(
    @Inject(ROUND_REPOSITORY) private readonly roundRepository: IRoundRepository,
    @Inject(BET_REPOSITORY) private readonly betRepository: IBetRepository,
    private readonly placeBetUseCase: PlaceBetUseCase,
    private readonly cashOutUseCase: CashOutUseCase,
    private readonly orchestrator: RoundOrchestratorService,
    private readonly gateway: GameGateway,
    private readonly prisma: PrismaService,
  ) {}

  @Get('health')
  health() {
    return { status: 'ok', service: 'games' };
  }

  @Get('rounds/current')
  async getCurrentRound() {
    const round = await this.roundRepository.findCurrent();
    if (!round) return null;

    return {
      id: round.id,
      roundNumber: round.roundNumber,
      phase: round.phase,
      serverSeedHash: round.serverSeedHash,
      bettingEndsAt: round.bettingEndsAt,
      startedAt: round.startedAt,
      crashedAt: round.crashedAt,
      bets: round.bets.map((b) => ({
        id: b.id,
        playerId: b.playerId,
        playerUsername: b.playerUsername,
        amount: serializeBigInt(b.amount),
        status: b.status,
        cashoutMultiplier: b.cashoutMultiplier,
        payout: serializeBigInt(b.payout),
      })),
    };
  }

  @Get('rounds/history')
  async getRoundHistory(@Query('cursor') cursor?: string) {
    const rows = await this.prisma.round.findMany({
      where: { phase: RoundPhase.CRASHED },
      orderBy: { roundNumber: 'desc' },
      take: 21,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      select: {
        id: true,
        roundNumber: true,
        phase: true,
        serverSeedHash: true,
        crashPoint: true,
        bettingEndsAt: true,
        startedAt: true,
        crashedAt: true,
      },
    });

    const hasNext = rows.length === 21;
    const data = rows.slice(0, 20);

    return {
      data,
      nextCursor: hasNext ? data[data.length - 1].id : null,
    };
  }

  @Get('rounds/:id/verify')
  async verifyRound(@Param('id') id: string) {
    const round = await this.roundRepository.findById(id);
    if (!round) throw new NotFoundException(`Round ${id} not found`);

    return {
      roundId: round.id,
      roundNumber: round.roundNumber,
      serverSeedHash: round.serverSeedHash,
      serverSeed: round.phase === RoundPhase.CRASHED ? round.serverSeed : null,
      crashPoint: round.phase === RoundPhase.CRASHED ? round.crashPoint : null,
    };
  }

  @Get('bets/me')
  @UseGuards(JwtAuthGuard)
  async getMyBets(@Request() req: AuthRequest, @Query('page') page = '1') {
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const bets = await this.betRepository.findByPlayer(req.user.playerId, pageNum, 20);

    return {
      data: bets.map((b) => ({
        id: b.id,
        roundId: b.roundId,
        amount: serializeBigInt(b.amount),
        status: b.status,
        cashoutMultiplier: b.cashoutMultiplier,
        payout: serializeBigInt(b.payout),
        createdAt: b.createdAt,
      })),
      page: pageNum,
    };
  }

  @Post('bet')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.CREATED)
  async placeBet(@Request() req: AuthRequest, @Body() dto: PlaceBetDto) {
    try {
      const result = await this.placeBetUseCase.execute({
        playerId: req.user.playerId,
        playerUsername: req.user.username,
        amount: BigInt(dto.amount),
      });

      this.gateway.emit('bet:placed', {
        playerId: req.user.playerId,
        username: req.user.username,
        amount: dto.amount,
      });

      return { betId: result.betId, amount: dto.amount, status: 'PENDING_WALLET' };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      if (message.includes('already has a bet')) throw new ConflictException(message);
      throw new BadRequestException(message);
    }
  }

  @Post('bet/cashout')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async cashOut(@Request() req: AuthRequest) {
    const multiplierCents = Math.round(this.orchestrator.getCurrentMultiplier() * 100);

    try {
      const result = await this.cashOutUseCase.execute({
        playerId: req.user.playerId,
        currentMultiplier: multiplierCents,
      });

      this.gateway.emit('bet:cashout', {
        playerId: req.user.playerId,
        username: req.user.username,
        multiplier: result.cashoutMultiplier,
        payout: serializeBigInt(result.payout),
      });

      return {
        betId: result.betId,
        cashoutMultiplier: result.cashoutMultiplier,
        payout: serializeBigInt(result.payout),
      };
    } catch (err: unknown) {
      throw new BadRequestException(err instanceof Error ? err.message : String(err));
    }
  }
}
