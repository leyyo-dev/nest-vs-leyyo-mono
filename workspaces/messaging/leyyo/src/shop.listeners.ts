import {
  asl,
  Inject,
  Input,
  logger,
  Output,
  ServiceUnavailableError,
  type HandlerContext,
} from '@leyyo/core';
import { EVENT_MESSAGE, Listener, OnEvent } from '@leyyo/broker';
import { EventLog } from './event-log.ts';
import { OrderPlacedDto, RepairBookedDto } from './shop-events.dto.ts';
import { ORDER_PLACED, REPAIR_BOOKED } from './topics.ts';

const log = logger.named('velo.shop.StockListener');

/** Takes the bikes of a placed order off the shelf. */
@Listener({ purpose: 'stock', fromBeginning: true })
export class StockListener {
  @Inject(EventLog)
  private accessor _log!: EventLog;

  /** Handles a placed order; its data is checked by `OrderPlacedDto` before. */
  @OnEvent(ORDER_PLACED)
  @Input(OrderPlacedDto)
  @Output('undefined')
  placed(data: OrderPlacedDto): void {
    log.info('order placed received', { orderId: data.orderId });
    this._log.orders.push({
      orderId: data.orderId,
      quantity: data.quantity,
      correlationId: asl.correlationId,
    });
  }
}

/** Plans a booked repair; the workshop's planner is down for the repairs `fail-*`. */
@Listener({ purpose: 'workshop', fromBeginning: true })
export class WorkshopListener {
  @Inject(EventLog)
  private accessor _log!: EventLog;

  /** Plans the repair, or fails. The retries are Leyyo's defaults. */
  @OnEvent(REPAIR_BOOKED)
  @Input(RepairBookedDto)
  @Output('undefined')
  booked(data: RepairBookedDto): void {
    this._log.repairAttempts[data.repairId] = (this._log.repairAttempts[data.repairId] ?? 0) + 1;
    if (data.repairId.startsWith('fail-')) {
      throw new ServiceUnavailableError({ service: 'planner', repairId: data.repairId });
    }
    this._log.repairsPlanned.push(data.repairId);
  }
}

/** Watches the dead letters of both topics. */
@Listener({ purpose: 'dead-letters', fromBeginning: true })
export class DeadLetterListener {
  @Inject(EventLog)
  private accessor _log!: EventLog;

  /** Records a dead letter with the headers Leyyo gave it. */
  @OnEvent(`${ORDER_PLACED}.dlq`, `${REPAIR_BOOKED}.dlq`)
  @Input('unknown')
  @Output('undefined')
  dead(data: unknown, ctx: HandlerContext): void {
    const message = ctx.get(EVENT_MESSAGE);
    this._log.deadLetters.push({
      topic: message.topic,
      data,
      error: message.headers['dlq-error'],
      attempts: message.headers['dlq-attempts'],
    });
  }
}
