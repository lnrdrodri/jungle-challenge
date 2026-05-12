import 'reflect-metadata';
import { describe, it, expect, beforeAll, afterAll, mock } from 'bun:test';
import { Test } from '@nestjs/testing';
import { ValidationPipe, ExecutionContext, ConflictException, NotFoundException, UnauthorizedException } from '@nestjs/common';
import request from 'supertest';

import { WalletsController } from '../../src/presentation/controllers/wallets.controller';
import { JwtAuthGuard } from '../../src/infrastructure/auth/jwt.guard';
import { WALLET_REPOSITORY } from '../../src/infrastructure/injection-tokens';
import { CreateWalletUseCase } from '../../src/application/use-cases/create-wallet.use-case';
import { GetWalletUseCase } from '../../src/application/use-cases/get-wallet.use-case';

const PLAYER = { playerId: 'player-1', username: 'alice' };

const mockGuard = {
  canActivate: (ctx: ExecutionContext) => {
    ctx.switchToHttp().getRequest().user = PLAYER;
    return true;
  },
};

const denyGuard = {
  canActivate: () => { throw new UnauthorizedException(); },
};

const mockWalletRepo = {
  findById: mock(() => Promise.resolve(null)),
  findByPlayerId: mock(() => Promise.resolve(null)),
  save: mock(() => Promise.resolve()),
};

const mockCreateWallet = {
  execute: mock(() =>
    Promise.resolve({ walletId: 'w1', playerId: PLAYER.playerId, balance: '0' }),
  ),
};

const mockGetWallet = {
  execute: mock(() =>
    Promise.resolve({ walletId: 'w1', playerId: PLAYER.playerId, balance: '1000' }),
  ),
};

describe('WalletsController (e2e)', () => {
  let app: any;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [WalletsController],
      providers: [
        { provide: WALLET_REPOSITORY, useValue: mockWalletRepo },
        { provide: CreateWalletUseCase, useValue: mockCreateWallet },
        { provide: GetWalletUseCase, useValue: mockGetWallet },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue(mockGuard)
      .compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /health → 200', async () => {
    const res = await request(app.getHttpServer()).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', service: 'wallets' });
  });

  it('POST /wallets without token → 401', async () => {
    const moduleRef2 = await Test.createTestingModule({
      controllers: [WalletsController],
      providers: [
        { provide: WALLET_REPOSITORY, useValue: mockWalletRepo },
        { provide: CreateWalletUseCase, useValue: mockCreateWallet },
        { provide: GetWalletUseCase, useValue: mockGetWallet },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue(denyGuard)
      .compile();

    const app2 = moduleRef2.createNestApplication();
    await app2.init();

    const res = await request(app2.getHttpServer()).post('/wallets');
    expect(res.status).toBe(401);
    await app2.close();
  });

  it('POST /wallets with token → 201', async () => {
    const res = await request(app.getHttpServer()).post('/wallets');
    expect(res.status).toBe(201);
    expect(res.body.walletId).toBe('w1');
    expect(res.body.balance).toBe('0');
  });

  it('POST /wallets when wallet already exists → 409', async () => {
    mockCreateWallet.execute.mockImplementation(() =>
      Promise.reject(new ConflictException('Wallet already exists')),
    );

    const res = await request(app.getHttpServer()).post('/wallets');
    expect(res.status).toBe(409);

    mockCreateWallet.execute.mockImplementation(() =>
      Promise.resolve({ walletId: 'w1', playerId: PLAYER.playerId, balance: '0' }),
    );
  });

  it('GET /wallets/me without token → 401', async () => {
    const moduleRef3 = await Test.createTestingModule({
      controllers: [WalletsController],
      providers: [
        { provide: WALLET_REPOSITORY, useValue: mockWalletRepo },
        { provide: CreateWalletUseCase, useValue: mockCreateWallet },
        { provide: GetWalletUseCase, useValue: mockGetWallet },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue(denyGuard)
      .compile();

    const app3 = moduleRef3.createNestApplication();
    await app3.init();

    const res = await request(app3.getHttpServer()).get('/wallets/me');
    expect(res.status).toBe(401);
    await app3.close();
  });

  it('GET /wallets/me with token → 200', async () => {
    const res = await request(app.getHttpServer()).get('/wallets/me');
    expect(res.status).toBe(200);
    expect(res.body.walletId).toBe('w1');
    expect(res.body.balance).toBe('1000');
  });

  it('GET /wallets/me when wallet not found → 404', async () => {
    mockGetWallet.execute.mockImplementation(() =>
      Promise.reject(new NotFoundException('Wallet not found')),
    );

    const res = await request(app.getHttpServer()).get('/wallets/me');
    expect(res.status).toBe(404);

    mockGetWallet.execute.mockImplementation(() =>
      Promise.resolve({ walletId: 'w1', playerId: PLAYER.playerId, balance: '1000' }),
    );
  });
});
