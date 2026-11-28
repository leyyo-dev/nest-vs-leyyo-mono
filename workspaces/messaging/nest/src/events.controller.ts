import { Body, Controller, Get, Inject, Module, Post, type OnModuleInit } from '@nestjs/common';
import { ClientKafka, ClientsModule, Transport } from '@nestjs/microservices';
import { EventLog } from './event-log.ts';
import { ShopHandlers } from './shop.handlers.ts';
import { OrderPlacedDto } from './shop-events.dto.ts';
import { ORDER_PLACED } from './topics.ts';

/** The Kafka brokers, the same key as the Leyyo half reads (`h1:9092;h2:9092`). */
export const KAFKA_BROKERS = (process.env['BROKER_KAFKA_BROKERS'] ?? 'localhost:39095').split(';');

/** Publishes the shop's events over HTTP and shows what its handlers saw. */
@Controller('events')
class EventsController implements OnModuleInit {
  constructor(
    @Inject('SHOP_EVENTS') private readonly _client: ClientKafka,
    private readonly _log: EventLog,
  ) {}

  /** Connects the producer, as the documentation does. */
  async onModuleInit(): Promise<void> {
    await this._client.connect();
  }

  /** Publishes a placed order. */
  @Post('orders')
  placed(@Body() input: OrderPlacedDto): void {
    this._client.emit(ORDER_PLACED, { key: input.bikeId, value: input });
  }

  /** What the handlers saw so far. */
  @Get('seen')
  seen(): EventLog {
    return this._log;
  }
}

/** The shop with its events on Kafka: a producer client and the handlers of a hybrid app. */
@Module({
  imports: [
    ClientsModule.register([
      {
        name: 'SHOP_EVENTS',
        transport: Transport.KAFKA,
        options: { client: { clientId: 'shop', brokers: KAFKA_BROKERS }, producerOnlyMode: true },
      },
    ]),
  ],
  controllers: [EventsController, ShopHandlers],
  providers: [EventLog],
})
export class EventsModule {}
