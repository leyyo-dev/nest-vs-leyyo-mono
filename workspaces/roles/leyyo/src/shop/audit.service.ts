import { Injectable } from '@leyyo/core';
import { caller } from '@leyyo/caller';
import { constructed } from './constructions.ts';

/** Two levels below the handler: names the user of the running call, without getting it passed. */
@Injectable()
export class AuditService {
  constructor() {
    constructed('AuditService');
  }

  /** The user of the running call, or what reading it outside a call gives. */
  who(): string {
    try {
      return caller.userId ?? '(no user)';
    } catch (e) {
      return `(threw ${e instanceof Error ? e.name : typeof e})`;
    }
  }
}
