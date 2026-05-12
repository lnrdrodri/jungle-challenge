import { DomainEvent } from './domain-event';

export class BetActivatedEvent implements DomainEvent {
  readonly eventName = 'BetActivated';

  constructor(
    public readonly betId: string,
    public readonly roundId: string,
    public readonly playerId: string,
  ) {}
}
