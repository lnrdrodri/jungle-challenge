export interface IMessagePublisher {
  publish(queue: string, payload: Record<string, unknown>): Promise<void>;
}

export const MESSAGE_PUBLISHER = Symbol('MESSAGE_PUBLISHER');
