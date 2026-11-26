import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { EventsHandler, type IEventHandler } from '@nestjs/cqrs';
import { RepairBookedEvent } from './repair-booked.event.ts';

/** The board of the workshop: the repairs it knows of. */
@Injectable()
export class WorkshopBoard {
  /** The ids of the repairs on the board. */
  readonly repairs: string[] = [];
}

/** Puts a booked repair on the board. */
@EventsHandler(RepairBookedEvent)
export class BoardHandler implements IEventHandler<RepairBookedEvent> {
  constructor(private readonly _board: WorkshopBoard) {}

  /** Adds the repair. */
  handle(event: RepairBookedEvent): void {
    this._board.repairs.push(event.repairId);
  }
}

/** Mails the customer about a booked repair; its mail server is down, so it always throws. */
@EventsHandler(RepairBookedEvent)
export class MailHandler implements IEventHandler<RepairBookedEvent> {
  /** Fails, as a handler with a broken dependency does. */
  handle(event: RepairBookedEvent): void {
    throw new ServiceUnavailableException(`mail server down for ${event.repairId}`);
  }
}
