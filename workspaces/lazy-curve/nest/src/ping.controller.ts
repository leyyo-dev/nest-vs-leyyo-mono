import { Controller, Get } from '@nestjs/common';

/** `GET /ping`: the first answer of a start, touching no feature area. */
@Controller('ping')
export class PingController {
  /** Answers at once. */
  @Get()
  ping(): string {
    return 'pong';
  }
}
