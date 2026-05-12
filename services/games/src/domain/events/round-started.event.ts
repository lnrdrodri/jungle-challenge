import { DomainEvent } from './domain-event';

export class RoundStartedEvent implements DomainEvent {
  readonly eventName = 'RoundStarted';

  constructor(
    public readonly roundId: string,
    public readonly roundNumber: number,
    public readonly crashPoint: number,
    public readonly bettingEndsAt: Date,
  ) {}
}
