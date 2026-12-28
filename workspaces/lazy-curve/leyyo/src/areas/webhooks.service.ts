import { Fqn, Injectable } from '@leyyo/core';
import Ajv from 'ajv';
import { FQN } from '../leyyo/namespace.ts';

/** Incoming webhooks of partners, checked against a JSON schema with Ajv. */
@Fqn(FQN)
@Injectable()
export class WebhooksService {
  private readonly _isEvent = new Ajv().compile({
    type: 'object',
    required: ['event'],
    properties: { event: { type: 'string' } },
  });

  /** Whether `body` is a webhook event. */
  accept(body: unknown): string {
    return this._isEvent(body) ? 'accepted' : 'refused';
  }
}
