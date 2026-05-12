import { WebSocketGateway, WebSocketServer, OnGatewayInit } from '@nestjs/websockets';
import { Server } from 'socket.io';

@WebSocketGateway({ cors: { origin: '*' }, namespace: '/games' })
export class GameGateway implements OnGatewayInit {
  @WebSocketServer()
  private server: Server;

  afterInit(_server: Server): void {}

  emit(event: string, payload: unknown): void {
    this.server.emit(event, payload);
  }
}
