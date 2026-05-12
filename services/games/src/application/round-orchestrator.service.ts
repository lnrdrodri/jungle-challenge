import { Injectable, OnModuleInit, OnModuleDestroy, Inject } from '@nestjs/common';
import { StartRoundUseCase } from './use-cases/start-round.use-case';
import { StartRunningUseCase } from './use-cases/start-running.use-case';
import { CrashRoundUseCase } from './use-cases/crash-round.use-case';
import { GameGateway } from '../infrastructure/websocket/game.gateway';
import type { IRoundRepository } from '../domain/repositories/round.repository';
import { ROUND_REPOSITORY } from '../infrastructure/injection-tokens';
import { RoundPhase } from '../domain/round.phase';

const BETTING_DURATION_MS = 10_000;
const TICK_INTERVAL_MS = 100;
const POST_CRASH_DELAY_MS = 3_000;

@Injectable()
export class RoundOrchestratorService implements OnModuleInit, OnModuleDestroy {
  private currentRoundId: string | null = null;
  private currentRoundNumber: number | null = null;
  private currentCrashPoint: number | null = null;
  private startedAt: number | null = null;
  private tickInterval: ReturnType<typeof setInterval> | null = null;
  private phase: 'IDLE' | 'BETTING' | 'RUNNING' | 'CRASHED' = 'IDLE';
  private currentMultiplier = 1.0;

  constructor(
    @Inject(ROUND_REPOSITORY) private readonly roundRepository: IRoundRepository,
    private readonly startRoundUseCase: StartRoundUseCase,
    private readonly startRunningUseCase: StartRunningUseCase,
    private readonly crashRoundUseCase: CrashRoundUseCase,
    private readonly gateway: GameGateway,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.recoverStaleRound();
    this.startBettingPhase();
  }

  onModuleDestroy(): void {
    if (this.tickInterval) {
      clearInterval(this.tickInterval);
    }
  }

  private async recoverStaleRound(): Promise<void> {
    const stale = await this.roundRepository.findCurrent();
    if (!stale) return;

    try {
      if (stale.phase === RoundPhase.BETTING) {
        stale.startRunning();
      }
      stale.crash();
      await this.roundRepository.save(stale);
      console.log(`[Orchestrator] Recovered stale round ${stale.roundNumber} → CRASHED`);
    } catch (err) {
      console.error('[Orchestrator] Failed to recover stale round:', err);
    }
  }

  getCurrentMultiplier(): number {
    return this.currentMultiplier;
  }

  private async startBettingPhase(): Promise<void> {
    try {
      const result = await this.startRoundUseCase.execute({ bettingDurationMs: BETTING_DURATION_MS });

      this.currentRoundId = result.roundId;
      this.currentRoundNumber = result.roundNumber;
      this.currentCrashPoint = result.crashPoint;
      this.currentMultiplier = 1.0;
      this.phase = 'BETTING';

      this.gateway.emit('round:betting_started', {
        roundId: result.roundId,
        roundNumber: result.roundNumber,
        seedHash: result.serverSeedHash,
        bettingEndsAt: result.bettingEndsAt,
      });

      setTimeout(() => this.startRunning(), BETTING_DURATION_MS);
    } catch (err) {
      console.error('[Orchestrator] Failed to start betting phase:', err);
      setTimeout(() => this.startBettingPhase(), POST_CRASH_DELAY_MS);
    }
  }

  private async startRunning(): Promise<void> {
    try {
      const result = await this.startRunningUseCase.execute();

      this.startedAt = Date.now();
      this.phase = 'RUNNING';

      this.gateway.emit('round:started', {
        roundId: result.roundId,
        startedAt: result.startedAt,
      });

      this.tickInterval = setInterval(() => this.tick(), TICK_INTERVAL_MS);
    } catch (err) {
      console.error('[Orchestrator] Failed to start running phase:', err);
      setTimeout(() => this.startBettingPhase(), POST_CRASH_DELAY_MS);
    }
  }

  private tick(): void {
    if (this.phase !== 'RUNNING' || this.startedAt === null || this.currentCrashPoint === null) {
      return;
    }

    const elapsed = Date.now() - this.startedAt;
    const multiplier = Math.floor(Math.pow(Math.E, 0.00006 * elapsed) * 100) / 100;
    this.currentMultiplier = multiplier;

    this.gateway.emit('round:tick', { multiplier });

    // crashPoint is multiplier * 100 (e.g. 150 = 1.50x)
    if (Math.round(multiplier * 100) >= this.currentCrashPoint) {
      this.crash();
    }
  }

  private async crash(): Promise<void> {
    if (this.tickInterval) {
      clearInterval(this.tickInterval);
      this.tickInterval = null;
    }

    if (this.phase !== 'RUNNING' || this.currentRoundId === null) return;
    this.phase = 'CRASHED';

    try {
      const result = await this.crashRoundUseCase.execute({ roundId: this.currentRoundId });

      this.gateway.emit('round:crashed', {
        roundId: result.roundId,
        roundNumber: this.currentRoundNumber,
        crashPoint: result.crashPoint,
        serverSeed: result.serverSeed,
      });
    } catch (err) {
      console.error('[Orchestrator] Failed to crash round:', err);
    } finally {
      setTimeout(() => this.startBettingPhase(), POST_CRASH_DELAY_MS);
    }
  }
}
