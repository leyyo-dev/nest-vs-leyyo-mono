import { Body, Controller, Post } from '@nestjs/common';
import { IsString } from 'class-validator';
import { NewsGateway } from './news.gateway.ts';
import { VerifiedNewsGateway } from './verified-news.gateway.ts';

/** `POST /news`: a piece of news for the clients. */
export class NewsDto {
  @IsString() text: string;
}

/** Sends a piece of news to every connected client: the broadcast of A21. */
@Controller('news')
export class NewsController {
  constructor(
    private readonly _gateway: NewsGateway,
    private readonly _verified: VerifiedNewsGateway,
  ) {}

  /** Broadcasts the news on both gateways. */
  @Post()
  send(@Body() input: NewsDto): void {
    this._gateway.broadcast(input.text);
    this._verified.broadcast(input.text);
  }
}
