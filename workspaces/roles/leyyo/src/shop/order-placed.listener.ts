import { Inject, Injectable } from '@leyyo/core';
import { OnLocalEvent } from '@leyyo/app-events';
import { AuditService } from './audit.service.ts';
import { Journal } from './journal.ts';
import { ORDER_PLACED } from './order-placed.event.ts';

/** Writes who placed an order into the journal; the event does not carry the user. */
@Injectable()
export class OrderPlacedListener {
  @Inject(AuditService)
  private accessor _audit!: AuditService;
  @Inject(Journal)
  private accessor _journal!: Journal;

  /** Notes the user the handler sees. */
  @OnLocalEvent(ORDER_PLACED)
  note(): void {
    this._journal.events.push(this._audit.who());
  }
}
