import { Get } from '@leyyo/common-http';
import { NoInput, Output } from '@leyyo/core';
import { queues } from '@leyyo/queue';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';

/** A welcome e-mail the queue gave up, as the route answers it. */
interface FailedMail {
  id: string;
  attempts: number;
  reason: string | undefined;
}

/** What an operator reads: the welcome e-mails the queue gave up. The team guards the route. */
@Controller({ path: '/mails' })
@Public()
export class FailedMailsController {
  /** The failed jobs of the queue, the latest first. */
  @Get('/failed')
  @NoInput()
  @Output('velo.shop.FailedMail[]')
  async listFailed(): Promise<FailedMail[]> {
    const page = await queues.get().listFailed('customers.send-welcome', { limit: 50, offset: 0 });
    return page.items.map((j) => ({ id: j.id, attempts: j.attempts, reason: j.reason }));
  }
}
