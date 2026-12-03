import { Input } from '@leyyo/core';
import { Dispatcher, Enqueue, enqueued } from '@leyyo/queue';
import { WelcomeMailInput } from './customer.dto.ts';

/** Adds the welcome e-mail of a new customer to the queue. */
@Dispatcher()
export class WelcomeMailDispatcher {
  /** Answers the id of the job. */
  @Enqueue('customers.send-welcome')
  @Input(WelcomeMailInput)
  sendWelcome(data: WelcomeMailInput): Promise<string> {
    return enqueued(data);
  }
}
