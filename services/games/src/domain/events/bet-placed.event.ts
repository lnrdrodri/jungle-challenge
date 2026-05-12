import { DomainEvent } from './domain-event';

export class BetPlacedEvent implements DomainEvent {
  readonly eventName = 'BetPlaced';

  constructor(
    public readonly betId: string,
    public readonly roundId: string,
    public readonly playerId: string,
    public readonly playerUsername: string,
    public readonly amount: bigint,
  ) {}
}
