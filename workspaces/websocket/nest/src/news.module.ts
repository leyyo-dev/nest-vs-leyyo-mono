import { Module } from '@nestjs/common';
import { FeedController } from './feed.controller.ts';
import { NewsController } from './news.controller.ts';
import { NewsGateway } from './news.gateway.ts';
import { VerifiedNewsGateway } from './verified-news.gateway.ts';

/** Live news over WebSocket, and the route that broadcasts it. */
@Module({
  controllers: [NewsController, FeedController],
  providers: [NewsGateway, VerifiedNewsGateway],
})
export class NewsModule {}
