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
import { kafkaCall } from '@leyyo/broker-kafka';
import { EventLog } from './event-log.ts';
import { OrderPlacedDto, RepairBookedDto, ShelfCountedDto } from './shop-events.dto.ts';
import { ORDER_PLACED, REPAIR_BOOKED, SHELF_COUNTED } from './topics.ts';
import { FQN } from './leyyo/namespace.ts';

const log = logger.named(FQN.of('StockListener'));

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

/** Books a counted shelf; the stock system is down for the counts `fail-*`. */
@Listener({ purpose: 'count', fromBeginning: true })
export class CountListener {
  @Inject(EventLog)
  private accessor _log!: EventLog;

  /** Books the count, or fails. The retries and the partitions at once are Leyyo's defaults. */
  @OnEvent(SHELF_COUNTED)
  @Input(ShelfCountedDto)
  @Output('undefined')
  counted(data: ShelfCountedDto): void {
    (this._log.countAttempts[data.countId] ??= []).push(Date.now());
    if (data.countId.startsWith('fail-')) {
      throw new ServiceUnavailableError({ service: 'stock', countId: data.countId });
    }
    this._log.counts.push({
      countId: data.countId,
      partition: kafkaCall.partition,
      atMs: Date.now(),
    });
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
