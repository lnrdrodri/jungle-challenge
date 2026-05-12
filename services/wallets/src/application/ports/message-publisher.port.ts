export interface IMessagePublisher {
  publish(queue: string, payload: unknown): Promise<void>;
}
