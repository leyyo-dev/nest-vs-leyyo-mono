import { Module } from '@nestjs/common';
import { NewsController } from './news.controller.ts';
import { NewsGateway } from './news.gateway.ts';

/** Live news over WebSocket, and the route that broadcasts it. */
@Module({ controllers: [NewsController], providers: [NewsGateway] })
export class NewsModule {}
