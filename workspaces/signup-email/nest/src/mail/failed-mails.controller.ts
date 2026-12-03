import { Controller, Get } from '@nestjs/common';
import { OutboxDeadLetters } from '@nestjs/outbox';

/** A welcome e-mail the outbox gave up. */
interface FailedMail {
  id: string;
  attempts: number;
  reason: string;
  lastError: string | null;
}

/** What an operator reads: the dead letters of the sign-up topic. The team guards the route. */
@Controller('mails')
export class FailedMailsController {
  constructor(private readonly deadLetters: OutboxDeadLetters) {}

  /** The dead letters, the newest first. */
  @Get('failed')
  async listFailed(): Promise<FailedMail[]> {
    const letters = await this.deadLetters.list({ topic: 'customer.signed-up' });
    return letters.map((l) => ({
      id: l.id,
      attempts: l.attempts,
      reason: l.reason,
      lastError: l.lastError,
    }));
  }
}
