import { Injectable } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import type { IRoundRepository } from '../../domain/repositories/round.repository';
import { Round, type RoundProps } from '../../domain/round.aggregate';
import { type BetProps } from '../../domain/bet.entity';
import { RoundPhase } from '../../domain/round.phase';
import { BetStatus } from '../../domain/bet.status';

@Injectable()
export class PrismaRoundRepository implements IRoundRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: string): Promise<Round | null> {
    const row = await this.prisma.round.findUnique({
      where: { id },
      include: { bets: true },
    });
    return row ? this.toDomain(row) : null;
  }

  async findCurrent(): Promise<Round | null> {
    const row = await this.prisma.round.findFirst({
      where: { phase: { in: ['BETTING', 'RUNNING'] } },
      orderBy: { roundNumber: 'desc' },
      include: { bets: true },
    });
    return row ? this.toDomain(row) : null;
  }

  async findByRoundNumber(roundNumber: number): Promise<Round | null> {
    const row = await this.prisma.round.findUnique({
      where: { roundNumber },
      include: { bets: true },
    });
    return row ? this.toDomain(row) : null;
  }

  async getNextRoundNumber(): Promise<number> {
    const result = await this.prisma.$queryRaw<[{ nextval: bigint }]>`
      SELECT nextval(pg_get_serial_sequence('"Round"', 'roundNumber'))
    `;
    return Number(result[0].nextval);
  }

  async save(round: Round): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.round.upsert({
        where: { id: round.id },
        create: {
          id: round.id,
          roundNumber: round.roundNumber,
          phase: round.phase,
          serverSeed: round.serverSeed,
          serverSeedHash: round.serverSeedHash,
          crashPoint: round.crashPoint,
          bettingEndsAt: round.bettingEndsAt,
          startedAt: round.startedAt,
          crashedAt: round.crashedAt,
          createdAt: round.createdAt,
        },
        update: {
          phase: round.phase,
          startedAt: round.startedAt,
          crashedAt: round.crashedAt,
          serverSeed: round.serverSeed,
        },
      });

      for (const bet of round.bets) {
        await tx.bet.upsert({
          where: { id: bet.id },
          create: {
            id: bet.id,
            roundId: bet.roundId,
            playerId: bet.playerId,
            playerUsername: bet.playerUsername,
            amount: bet.amount,
            status: bet.status,
            cashoutMultiplier: bet.cashoutMultiplier,
            payout: bet.payout,
            createdAt: bet.createdAt,
          },
          update: {
            status: bet.status,
            cashoutMultiplier: bet.cashoutMultiplier,
            payout: bet.payout,
          },
        });
      }
    });
  }

  private toDomain(row: {
    id: string;
    roundNumber: number;
    phase: string;
    serverSeed: string | null;
    serverSeedHash: string;
    crashPoint: number;
    bettingEndsAt: Date;
    startedAt: Date | null;
    crashedAt: Date | null;
    createdAt: Date;
    bets: {
      id: string;
      roundId: string;
      playerId: string;
      playerUsername: string;
      amount: bigint;
      status: string;
      cashoutMultiplier: number | null;
      payout: bigint | null;
      createdAt: Date;
    }[];
  }): Round {
    const bets: BetProps[] = row.bets.map((b) => ({
      id: b.id,
      roundId: b.roundId,
      playerId: b.playerId,
      playerUsername: b.playerUsername,
      amount: b.amount,
      status: b.status as BetStatus,
      cashoutMultiplier: b.cashoutMultiplier,
      payout: b.payout,
      createdAt: b.createdAt,
    }));

    const props: RoundProps = {
      id: row.id,
      roundNumber: row.roundNumber,
      phase: row.phase as RoundPhase,
      serverSeed: row.serverSeed,
      serverSeedHash: row.serverSeedHash,
      crashPoint: row.crashPoint,
      bettingEndsAt: row.bettingEndsAt,
      startedAt: row.startedAt,
      crashedAt: row.crashedAt,
      createdAt: row.createdAt,
      bets,
    };

    return Round.reconstitute(props);
  }
}
