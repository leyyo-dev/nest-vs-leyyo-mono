import { Input, Fqn } from '@leyyo/core';
import { Dispatcher, Enqueue, enqueued, type DispatchOptions } from '@leyyo/queue';
import { WelcomeMailInput } from './customer.dto.ts';
import { FQN } from '../shop/namespace.ts';

/** Adds the welcome e-mail of a new customer to the queue. */
@Fqn(FQN.of('WelcomeMailDispatcher'))
@Dispatcher()
export class WelcomeMailDispatcher {
  /** Answers the id of the job; with `options.tx` the job is written in the caller's transaction. */
  @Enqueue('customers.send-welcome')
  @Input(WelcomeMailInput)
  sendWelcome(data: WelcomeMailInput, options?: DispatchOptions): Promise<string> {
    return enqueued(data, options);
  }
}
