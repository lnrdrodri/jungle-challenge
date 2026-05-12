import { Injectable } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import type { IBetRepository } from '../../domain/repositories/bet.repository';
import { Bet, type BetProps } from '../../domain/bet.entity';
import { BetStatus } from '../../domain/bet.status';

@Injectable()
export class PrismaBetRepository implements IBetRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: string): Promise<Bet | null> {
    const row = await this.prisma.bet.findUnique({ where: { id } });
    return row ? this.toDomain(row) : null;
  }

  async findByRoundAndPlayer(roundId: string, playerId: string): Promise<Bet | null> {
    const row = await this.prisma.bet.findUnique({
      where: { roundId_playerId: { roundId, playerId } },
    });
    return row ? this.toDomain(row) : null;
  }

  async findByPlayer(playerId: string, page: number, limit: number): Promise<Bet[]> {
    const rows = await this.prisma.bet.findMany({
      where: { playerId },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    });
    return rows.map((r) => this.toDomain(r));
  }

  async save(bet: Bet): Promise<void> {
    await this.prisma.bet.upsert({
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

  private toDomain(row: {
    id: string;
    roundId: string;
    playerId: string;
    playerUsername: string;
    amount: bigint;
    status: string;
    cashoutMultiplier: number | null;
    payout: bigint | null;
    createdAt: Date;
  }): Bet {
    const props: BetProps = {
      id: row.id,
      roundId: row.roundId,
      playerId: row.playerId,
      playerUsername: row.playerUsername,
      amount: row.amount,
      status: row.status as BetStatus,
      cashoutMultiplier: row.cashoutMultiplier,
      payout: row.payout,
      createdAt: row.createdAt,
    };
    return Bet.reconstitute(props);
  }
}
