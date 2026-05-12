import { randomUUID } from 'crypto';
import { RoundPhase } from './round.phase';
import { BetStatus } from './bet.status';
import { Bet, BetProps, CreateBetProps } from './bet.entity';
import { DomainEvent } from './events/domain-event';
import { RoundStartedEvent } from './events/round-started.event';
import { RoundCrashedEvent } from './events/round-crashed.event';
import { ProvablyFair } from './provably-fair';

export interface RoundProps {
  id: string;
  roundNumber: number;
  phase: RoundPhase;
  serverSeed: string | null;
  serverSeedHash: string;
  crashPoint: number;
  bettingEndsAt: Date;
  startedAt: Date | null;
  crashedAt: Date | null;
  createdAt: Date;
  bets: BetProps[];
}

export interface CreateRoundProps {
  id: string;
  roundNumber: number;
  bettingEndsAt: Date;
}

export class Round {
  readonly id: string;
  readonly roundNumber: number;
  readonly serverSeedHash: string;
  readonly crashPoint: number;
  readonly bettingEndsAt: Date;
  readonly createdAt: Date;

  private _phase: RoundPhase;
  private _serverSeed: string | null;
  private _startedAt: Date | null;
  private _crashedAt: Date | null;
  private _bets: Bet[];
  private _domainEvents: DomainEvent[] = [];

  private constructor(props: RoundProps) {
    this.id = props.id;
    this.roundNumber = props.roundNumber;
    this.serverSeedHash = props.serverSeedHash;
    this.crashPoint = props.crashPoint;
    this.bettingEndsAt = props.bettingEndsAt;
    this.createdAt = props.createdAt;
    this._phase = props.phase;
    this._serverSeed = props.serverSeed;
    this._startedAt = props.startedAt;
    this._crashedAt = props.crashedAt;
    this._bets = props.bets.map((b) => Bet.reconstitute(b));
  }

  static create(props: CreateRoundProps): Round {
    const serverSeed = ProvablyFair.generateServerSeed();
    const serverSeedHash = ProvablyFair.hashServerSeed(serverSeed);
    const crashPoint = ProvablyFair.computeCrashPoint(serverSeed, props.roundNumber);

    const round = new Round({
      id: props.id,
      roundNumber: props.roundNumber,
      phase: RoundPhase.BETTING,
      serverSeed,
      serverSeedHash,
      crashPoint,
      bettingEndsAt: props.bettingEndsAt,
      startedAt: null,
      crashedAt: null,
      createdAt: new Date(),
      bets: [],
    });

    round._domainEvents.push(
      new RoundStartedEvent(props.id, props.roundNumber, crashPoint, props.bettingEndsAt),
    );

    return round;
  }

  static reconstitute(props: RoundProps): Round {
    return new Round(props);
  }

  get phase(): RoundPhase {
    return this._phase;
  }

  get serverSeed(): string | null {
    return this._serverSeed;
  }

  get startedAt(): Date | null {
    return this._startedAt;
  }

  get crashedAt(): Date | null {
    return this._crashedAt;
  }

  get bets(): Bet[] {
    return [...this._bets];
  }

  get domainEvents(): DomainEvent[] {
    const betEvents = this._bets.flatMap((b) => b.domainEvents);
    return [...this._domainEvents, ...betEvents];
  }

  clearEvents(): void {
    this._domainEvents = [];
    this._bets.forEach((b) => b.clearEvents());
  }

  placeBet(props: { playerId: string; playerUsername: string; amount: bigint }): Bet {
    if (this._phase !== RoundPhase.BETTING) {
      throw new Error(
        `Cannot place bet in phase ${this._phase}. Betting is only allowed during BETTING phase.`,
      );
    }

    const duplicate = this._bets.find((b) => b.playerId === props.playerId);
    if (duplicate !== undefined) {
      throw new Error(
        `Player ${props.playerId} already has a bet in round ${this.id}.`,
      );
    }

    const createProps: CreateBetProps = {
      id: randomUUID(),
      roundId: this.id,
      playerId: props.playerId,
      playerUsername: props.playerUsername,
      amount: props.amount,
    };

    const bet = Bet.create(createProps);
    this._bets.push(bet);
    return bet;
  }

  activateBet(betId: string): void {
    const bet = this.findBetById(betId);
    bet.activate();
  }

  cancelBet(betId: string): void {
    const bet = this.findBetById(betId);
    bet.cancel();
  }

  cashOut(playerId: string, currentMultiplier: number): Bet {
    if (this._phase !== RoundPhase.RUNNING) {
      throw new Error(
        `Cannot cash out in phase ${this._phase}. Cashout is only allowed during RUNNING phase.`,
      );
    }

    const bet = this._bets.find(
      (b) => b.playerId === playerId && b.status === BetStatus.ACTIVE,
    );

    if (bet === undefined) {
      throw new Error(
        `No active bet found for player ${playerId} in round ${this.id}.`,
      );
    }

    bet.cashOut(currentMultiplier);
    return bet;
  }

  startRunning(): void {
    if (this._phase !== RoundPhase.BETTING) {
      throw new Error(
        `Cannot start running in phase ${this._phase}. Expected BETTING phase.`,
      );
    }
    this._phase = RoundPhase.RUNNING;
    this._startedAt = new Date();
  }

  crash(): void {
    if (this._phase !== RoundPhase.RUNNING) {
      throw new Error(
        `Cannot crash in phase ${this._phase}. Expected RUNNING phase.`,
      );
    }

    this._phase = RoundPhase.CRASHED;
    this._crashedAt = new Date();

    this._bets
      .filter((b) => b.status === BetStatus.ACTIVE)
      .forEach((b) => b.markLost());

    const serverSeed = this._serverSeed;
    if (serverSeed === null) {
      throw new Error(`Round ${this.id} has no server seed — cannot crash.`);
    }

    this._domainEvents.push(
      new RoundCrashedEvent(this.id, this.roundNumber, this.crashPoint, serverSeed),
    );
  }

  private findBetById(betId: string): Bet {
    const bet = this._bets.find((b) => b.id === betId);
    if (bet === undefined) {
      throw new Error(`Bet ${betId} not found in round ${this.id}.`);
    }
    return bet;
  }
}
