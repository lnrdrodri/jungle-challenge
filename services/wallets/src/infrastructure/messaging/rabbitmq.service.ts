import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import * as amqplib from 'amqplib';
import type { IMessagePublisher } from '../../application/ports/message-publisher.port';

const QUEUES = ['wallet.bet.debit', 'wallet.cashout.credit', 'games.bet.debit.result'];

@Injectable()
export class RabbitMQService implements IMessagePublisher, OnModuleInit, OnModuleDestroy {
  private connection!: amqplib.ChannelModel;
  private channel!: amqplib.Channel;
  private readonly _ready: Promise<void>;
  private _resolveReady!: () => void;

  constructor() {
    this._ready = new Promise<void>((resolve) => {
      this._resolveReady = resolve;
    });
  }

  async onModuleInit(): Promise<void> {
    const url = process.env.RABBITMQ_URL ?? 'amqp://localhost';
    this.connection = await amqplib.connect(url);
    this.channel = await this.connection.createChannel();
    for (const queue of QUEUES) {
      await this.channel.assertQueue(queue, { durable: true });
    }
    this._resolveReady();
  }

  async onModuleDestroy(): Promise<void> {
    await this.channel.close();
    await this.connection.close();
  }

  async publish(queue: string, payload: unknown): Promise<void> {
    await this._ready;
    this.channel.sendToQueue(
      queue,
      Buffer.from(JSON.stringify(payload)),
      { persistent: true },
    );
  }

  async consume(queue: string, handler: (msg: Record<string, unknown>) => Promise<void>): Promise<void> {
    await this._ready;
    await this.channel.consume(queue, async (msg) => {
      if (msg === null) return;
      try {
        await handler(JSON.parse(msg.content.toString()) as Record<string, unknown>);
        this.channel.ack(msg);
      } catch {
        this.channel.nack(msg, false, false);
      }
    });
  }
}
