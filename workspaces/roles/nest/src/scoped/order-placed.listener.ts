import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { constructed } from '../shop/constructions.ts';
import { Journal } from '../shop/journal.ts';
import { AuditService } from './audit.service.ts';

/** Writes who placed an order into the journal; the event does not carry the user. */
@Injectable()
export class OrderPlacedListener {
  constructor(
    private readonly audit: AuditService,
    private readonly journal: Journal,
  ) {
    constructed('OrderPlacedListener');
  }

  /** Notes the user the handler sees. */
  @OnEvent('order.placed')
  note(): void {
    this.journal.events.push(this.audit.who());
  }
}
