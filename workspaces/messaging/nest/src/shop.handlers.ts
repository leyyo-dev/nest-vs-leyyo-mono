import { Controller, Logger, ServiceUnavailableException } from '@nestjs/common';
import { Ctx, EventPattern, KafkaContext, Payload } from '@nestjs/microservices';
import { EventLog } from './event-log.ts';
import { OrderPlacedDto, RepairBookedDto, ShelfCountedDto } from './shop-events.dto.ts';
import { ORDER_PLACED, REPAIR_BOOKED, SHELF_COUNTED } from './topics.ts';

/** The event handlers of the shop, as the documentation's Kafka chapter writes them. */
@Controller()
export class ShopHandlers {
  private readonly _logger = new Logger(ShopHandlers.name);

  constructor(private readonly _log: EventLog) {}

  /** Takes the bikes of a placed order off the shelf. */
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-arguments -- `<string>` picks the untyped overload: Nest 12's typed one refuses the documented `@Ctx()` parameter
  @EventPattern<string>(ORDER_PLACED)
  placed(@Payload() data: OrderPlacedDto, @Ctx() context: KafkaContext): void {
    this._logger.log(`order placed received: ${data.orderId}`);
    this._log.orders.push({
      orderId: data.orderId,
      quantity: data.quantity,
      headers: Object.keys(context.getMessage().headers ?? {}),
    });
  }

  /** Plans a booked repair; the workshop's planner is down for the repairs `fail-*`. */
  @EventPattern<Record<string, RepairBookedDto>>(REPAIR_BOOKED)
  booked(@Payload() data: RepairBookedDto): void {
    this._log.repairAttempts[data.repairId] = (this._log.repairAttempts[data.repairId] ?? 0) + 1;
    if (data.repairId.startsWith('fail-')) {
      throw new ServiceUnavailableException(`planner down for ${data.repairId}`);
    }
    this._log.repairsPlanned.push(data.repairId);
  }

  /** Books a counted shelf; the stock system is down for the counts `fail-*`. */
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-arguments -- `<string>` picks the untyped overload: Nest 12's typed one refuses the documented `@Ctx()` parameter
  @EventPattern<string>(SHELF_COUNTED)
  counted(@Payload() data: ShelfCountedDto, @Ctx() context: KafkaContext): void {
    (this._log.countAttempts[data.countId] ??= []).push(Date.now());
    if (data.countId.startsWith('fail-')) {
      throw new ServiceUnavailableException(`stock system down for ${data.countId}`);
    }
    this._log.counts.push({
      countId: data.countId,
      partition: context.getPartition(),
      atMs: Date.now(),
    });
  }
}
