import { Controller, Logger } from '@nestjs/common';
import { Ctx, EventPattern, KafkaContext, Payload } from '@nestjs/microservices';
import { ORDER_PLACED } from '../shop/topics.ts';
import type { OrderPlaced } from './reserve.dto.ts';
import { fieldLog } from '../shop/field-log.ts';

/** The event handler of the stock service, as the documentation's Kafka chapter writes it. */
@Controller()
export class OrderPlacedHandler {
  private readonly logger = new Logger(OrderPlacedHandler.name);

  /** Takes the bikes of a placed order off the shelf; the id of the call is a header of the message. */
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-arguments -- `<string>` picks the untyped overload: Nest 12's typed one refuses the documented `@Ctx()` parameter
  @EventPattern<string>(ORDER_PLACED)
  placed(@Payload() data: OrderPlaced, @Ctx() context: KafkaContext): void {
    const correlationId = context.getMessage().headers?.['correlation-id']?.toString();
    fieldLog.write(this.logger, 'taking bikes off the shelf', { correlationId, order: data });
  }
}
