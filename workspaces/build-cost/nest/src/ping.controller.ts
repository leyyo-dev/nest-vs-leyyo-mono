import { Controller, Get } from '@nestjs/common';

/** `GET /ping`: answers without touching a feature area. */
@Controller('ping')
export class PingController {
  /** Answers at once. */
  @Get()
  ping(): string {
    return 'pong';
  }
}
