import 'reflect-metadata';
import { describe, it, expect, beforeAll, afterAll, mock } from 'bun:test';
import { Test } from '@nestjs/testing';
import { ValidationPipe, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import request from 'supertest';

import { GamesController } from '../../src/presentation/controllers/games.controller';
import { JwtAuthGuard } from '../../src/infrastructure/auth/jwt.guard';
import { ROUND_REPOSITORY, BET_REPOSITORY } from '../../src/infrastructure/injection-tokens';
import { MESSAGE_PUBLISHER } from '../../src/application/ports/message-publisher.port';
import { PlaceBetUseCase } from '../../src/application/use-cases/place-bet.use-case';
import { CashOutUseCase } from '../../src/application/use-cases/cash-out.use-case';
import { RoundOrchestratorService } from '../../src/application/round-orchestrator.service';
import { GameGateway } from '../../src/infrastructure/websocket/game.gateway';
import { PrismaService } from '../../src/infrastructure/persistence/prisma.service';
import { RoundPhase } from '../../src/domain/round.phase';
import { BetStatus } from '../../src/domain/bet.status';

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

const mockRoundRepo = {
  findCurrent: mock(() => Promise.resolve(null)),
  findById: mock(() => Promise.resolve(null)),
  findByRoundNumber: mock(() => Promise.resolve(null)),
  getNextRoundNumber: mock(() => Promise.resolve(1)),
  save: mock(() => Promise.resolve()),
};

const mockBetRepo = {
  findById: mock(() => Promise.resolve(null)),
  findByRoundAndPlayer: mock(() => Promise.resolve(null)),
  findByPlayer: mock(() => Promise.resolve([])),
  save: mock(() => Promise.resolve()),
};

const mockPlaceBet = { execute: mock(() => Promise.resolve({ betId: 'bet-1' })) };
const mockCashOut = {
  execute: mock(() =>
    Promise.resolve({ betId: 'bet-1', payout: 1500n, cashoutMultiplier: 150 }),
  ),
};
const mockOrchestrator = { getCurrentMultiplier: mock(() => 1.5) };
const mockGateway = { emit: mock(() => {}) };
const mockPrisma = {
  round: {
    findMany: mock(() =>
      Promise.resolve([
        {
          id: 'r1',
          roundNumber: 1,
          phase: RoundPhase.CRASHED,
          serverSeedHash: 'abc',
          crashPoint: 200,
          bettingEndsAt: new Date(),
          startedAt: new Date(),
          crashedAt: new Date(),
        },
      ]),
    ),
  },
};

describe('GamesController (e2e)', () => {
  let app: any;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [GamesController],
      providers: [
        { provide: ROUND_REPOSITORY, useValue: mockRoundRepo },
        { provide: BET_REPOSITORY, useValue: mockBetRepo },
        { provide: MESSAGE_PUBLISHER, useValue: { publish: mock(() => Promise.resolve()) } },
        { provide: PlaceBetUseCase, useValue: mockPlaceBet },
        { provide: CashOutUseCase, useValue: mockCashOut },
        { provide: RoundOrchestratorService, useValue: mockOrchestrator },
        { provide: GameGateway, useValue: mockGateway },
        { provide: PrismaService, useValue: mockPrisma },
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

  it('GET /health → 200 { status: ok, service: games }', async () => {
    const res = await request(app.getHttpServer()).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', service: 'games' });
  });

  it('GET /rounds/current → 200 when no round (empty body)', async () => {
    const res = await request(app.getHttpServer()).get('/rounds/current');
    expect(res.status).toBe(200);
    // NestJS serializes null as empty body; supertest parses it as {}
    expect(res.body === null || Object.keys(res.body).length === 0).toBe(true);
  });

  it('GET /rounds/history → 200 with data array', async () => {
    const res = await request(app.getHttpServer()).get('/rounds/history');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect('nextCursor' in res.body).toBe(true);
  });

  it('GET /rounds/:id/verify → 404 when round not found', async () => {
    const res = await request(app.getHttpServer()).get('/rounds/nonexistent/verify');
    expect(res.status).toBe(404);
  });

  it('GET /rounds/:id/verify → 200 with crashed round data', async () => {
    mockRoundRepo.findById.mockImplementation(() =>
      Promise.resolve({
        id: 'round-1',
        roundNumber: 1,
        phase: RoundPhase.CRASHED,
        serverSeedHash: 'hash-abc',
        serverSeed: 'seed-abc',
        crashPoint: 200,
      } as any),
    );

    const res = await request(app.getHttpServer()).get('/rounds/round-1/verify');
    expect(res.status).toBe(200);
    expect(res.body.serverSeed).toBe('seed-abc');
    expect(res.body.crashPoint).toBe(200);

    mockRoundRepo.findById.mockImplementation(() => Promise.resolve(null));
  });

  it('GET /bets/me without token → 401', async () => {
    const moduleRef2 = await Test.createTestingModule({
      controllers: [GamesController],
      providers: [
        { provide: ROUND_REPOSITORY, useValue: mockRoundRepo },
        { provide: BET_REPOSITORY, useValue: mockBetRepo },
        { provide: MESSAGE_PUBLISHER, useValue: { publish: mock(() => Promise.resolve()) } },
        { provide: PlaceBetUseCase, useValue: mockPlaceBet },
        { provide: CashOutUseCase, useValue: mockCashOut },
        { provide: RoundOrchestratorService, useValue: mockOrchestrator },
        { provide: GameGateway, useValue: mockGateway },
        { provide: PrismaService, useValue: mockPrisma },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue(denyGuard)
      .compile();

    const app2 = moduleRef2.createNestApplication();
    await app2.init();

    const res = await request(app2.getHttpServer()).get('/bets/me');
    expect(res.status).toBe(401);
    await app2.close();
  });

  it('GET /bets/me with token → 200 { data: [], page: 1 }', async () => {
    const res = await request(app.getHttpServer()).get('/bets/me');
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
    expect(res.body.page).toBe(1);
  });

  it('POST /bet with token and valid body → 201', async () => {
    const res = await request(app.getHttpServer())
      .post('/bet')
      .send({ amount: 500 });
    expect(res.status).toBe(201);
    expect(res.body.betId).toBe('bet-1');
  });

  it('POST /bet with invalid amount → 400', async () => {
    const res = await request(app.getHttpServer())
      .post('/bet')
      .send({ amount: 50 });
    expect(res.status).toBe(400);
  });

  it('POST /bet when use case throws → 400', async () => {
    mockPlaceBet.execute.mockImplementation(() => Promise.reject(new Error('No active round')));
    const res = await request(app.getHttpServer())
      .post('/bet')
      .send({ amount: 500 });
    expect(res.status).toBe(400);
    mockPlaceBet.execute.mockImplementation(() => Promise.resolve({ betId: 'bet-1' }));
  });

  it('POST /bet/cashout with token → 200', async () => {
    const res = await request(app.getHttpServer()).post('/bet/cashout');
    expect(res.status).toBe(200);
    expect(res.body.betId).toBe('bet-1');
    expect(res.body.cashoutMultiplier).toBe(150);
  });

  it('POST /bet/cashout when use case throws → 400', async () => {
    mockCashOut.execute.mockImplementation(() =>
      Promise.reject(new Error('No active bet')),
    );
    const res = await request(app.getHttpServer()).post('/bet/cashout');
    expect(res.status).toBe(400);
    mockCashOut.execute.mockImplementation(() =>
      Promise.resolve({ betId: 'bet-1', payout: 1500n, cashoutMultiplier: 150 }),
    );
  });
});
