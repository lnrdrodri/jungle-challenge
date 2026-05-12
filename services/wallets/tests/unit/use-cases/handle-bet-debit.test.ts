import { describe, it, expect, beforeEach, mock } from 'bun:test';
import { HandleBetDebitUseCase } from '../../../src/application/use-cases/handle-bet-debit.use-case';
import type { IWalletRepository } from '../../../src/domain/repositories/wallet.repository';
import type { IMessagePublisher } from '../../../src/application/ports/message-publisher.port';
import { Wallet } from '../../../src/domain/wallet.entity';

function makeWallet(balance = 1000n): Wallet {
  return Wallet.reconstitute({ id: 'w1', playerId: 'p1', balance, version: 0, createdAt: new Date() });
}

const INPUT = { betId: 'bet-1', roundId: 'round-1', playerId: 'p1', amount: 500n };

describe('HandleBetDebitUseCase', () => {
  let walletRepo: IWalletRepository;
  let publisher: IMessagePublisher;
  let useCase: HandleBetDebitUseCase;

  beforeEach(() => {
    walletRepo = {
      findById: mock(() => Promise.resolve(null)),
      findByPlayerId: mock(() => Promise.resolve(makeWallet())),
      save: mock(() => Promise.resolve()),
    } satisfies IWalletRepository;

    publisher = {
      publish: mock(() => Promise.resolve()),
    } satisfies IMessagePublisher;

    useCase = new HandleBetDebitUseCase(walletRepo as any, publisher as any);
  });

  it('debits wallet, saves with betId + type, publishes success=true', async () => {
    await useCase.execute(INPUT);

    expect(walletRepo.save).toHaveBeenCalledWith(expect.anything(), 'bet-1', 'BET_DEBIT');

    const publishCall = (publisher.publish as ReturnType<typeof mock>).mock.calls[0];
    expect(publishCall[0]).toBe('games.bet.debit.result');
    expect(publishCall[1]).toMatchObject({ betId: 'bet-1', roundId: 'round-1', success: true });
  });

  it('publishes success=false and does not save when wallet not found', async () => {
    (walletRepo.findByPlayerId as ReturnType<typeof mock>).mockImplementation(() =>
      Promise.resolve(null),
    );

    await useCase.execute(INPUT);

    expect(walletRepo.save).not.toHaveBeenCalled();
    const publishCall = (publisher.publish as ReturnType<typeof mock>).mock.calls[0];
    expect(publishCall[1]).toMatchObject({ success: false });
  });

  it('publishes success=false when balance is insufficient', async () => {
    (walletRepo.findByPlayerId as ReturnType<typeof mock>).mockImplementation(() =>
      Promise.resolve(makeWallet(100n)),
    );

    await useCase.execute({ ...INPUT, amount: 500n });

    const publishCall = (publisher.publish as ReturnType<typeof mock>).mock.calls[0];
    expect(publishCall[1]).toMatchObject({ success: false });
  });

  it('returns silently without publishing when save throws "Duplicate transaction"', async () => {
    (walletRepo.save as ReturnType<typeof mock>).mockImplementation(() =>
      Promise.reject(new Error('Duplicate transaction')),
    );

    await useCase.execute(INPUT);

    expect(publisher.publish).not.toHaveBeenCalled();
  });

  it('propagates unexpected errors from save', async () => {
    (walletRepo.save as ReturnType<typeof mock>).mockImplementation(() =>
      Promise.reject(new Error('DB connection lost')),
    );

    await expect(useCase.execute(INPUT)).rejects.toThrow('DB connection lost');
  });
});
