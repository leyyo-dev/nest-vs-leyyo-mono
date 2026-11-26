import { Injectable, ServiceUnavailableError } from '@leyyo/core';
import { OnLocalEvent } from '@leyyo/app-events';
import { REPAIR_BOOKED, type RepairBooked } from './repair-booked.event.ts';

/** The board of the workshop: the repairs it knows of. */
@Injectable()
export class WorkshopBoard {
  /** The ids of the repairs on the board. */
  readonly repairs: string[] = [];

  /** Puts a booked repair on the board. */
  @OnLocalEvent(REPAIR_BOOKED)
  add(event: RepairBooked): void {
    this.repairs.push(event.repairId);
  }
}

/** Mails the customer about a booked repair; its mail server is down, so it always throws. */
@Injectable()
export class RepairMailer {
  /** Fails, as a listener with a broken dependency does. */
  @OnLocalEvent(REPAIR_BOOKED)
  send(event: RepairBooked): void {
    throw new ServiceUnavailableError({ service: 'mail', repairId: event.repairId });
  }
}
