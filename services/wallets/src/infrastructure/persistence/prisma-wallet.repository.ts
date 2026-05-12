import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { Wallet } from '../../domain/wallet.entity';
import type { IWalletRepository } from '../../domain/repositories/wallet.repository';
import { PrismaService } from './prisma.service';

@Injectable()
export class PrismaWalletRepository implements IWalletRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: string): Promise<Wallet | null> {
    const row = await this.prisma.wallet.findUnique({ where: { id } });
    if (!row) return null;
    return Wallet.reconstitute({
      id: row.id,
      playerId: row.playerId,
      balance: row.balance,
      version: row.version,
      createdAt: row.createdAt,
    });
  }

  async findByPlayerId(playerId: string): Promise<Wallet | null> {
    const row = await this.prisma.wallet.findUnique({ where: { playerId } });
    if (!row) return null;
    return Wallet.reconstitute({
      id: row.id,
      playerId: row.playerId,
      balance: row.balance,
      version: row.version,
      createdAt: row.createdAt,
    });
  }

  async save(wallet: Wallet, betId?: string, type?: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      if (wallet.version === 1 && !betId) {
        // Initial creation
        await tx.wallet.create({
          data: {
            id: wallet.id,
            playerId: wallet.playerId,
            balance: wallet.balance,
            version: wallet.version,
            createdAt: wallet.createdAt,
          },
        });
        return;
      }

      // Optimistic locking update
      const updated = await tx.wallet.updateMany({
        where: { id: wallet.id, version: wallet.version - 1 },
        data: { balance: wallet.balance, version: wallet.version },
      });

      if (updated.count === 0) {
        throw new Error('Optimistic lock conflict');
      }

      if (betId && type) {
        try {
          await tx.transaction.create({
            data: {
              id: randomUUID(),
              walletId: wallet.id,
              amount: wallet.balance,
              type,
              betId,
            },
          });
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : String(err);
          if (msg.includes('Unique constraint') || msg.includes('unique constraint')) {
            throw new Error('Duplicate transaction');
          }
          throw err;
        }
      }
    });
  }
}
