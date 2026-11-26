import { Input, Output } from '@leyyo/core';
import { Post } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { wsServer } from '@leyyo/websocket';
import { NewsDto } from './news.dto.ts';

/** Sends a piece of news to every connected client: the broadcast of A21. */
@Controller({ path: '/news' })
@Public()
export class NewsController {
  /** Broadcasts the news. */
  @Post()
  @Input(NewsDto)
  @Output('undefined')
  async send(input: NewsDto): Promise<void> {
    await wsServer.broadcast('news', { text: input.text });
  }
}
