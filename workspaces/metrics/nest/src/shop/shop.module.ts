import { createKeyv } from '@keyv/redis';
import { BullModule } from '@nestjs/bullmq';
import { CacheModule } from '@nestjs/cache-manager';
import { Module } from '@nestjs/common';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { ScheduleModule } from '@nestjs/schedule';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Bike } from '../bikes/bike.entity.ts';
import { BikesController } from '../bikes/bikes.controller.ts';
import { BikesService } from '../bikes/bikes.service.ts';
import { OrdersController } from '../orders/orders.controller.ts';
import { ReceiptProcessor } from '../orders/receipt.processor.ts';
import { StockHandler } from '../orders/stock.handler.ts';
import { ENV, RECEIPTS } from './env.ts';
import { Seen, SeenController } from './seen.ts';

/**
 * The shop every entry runs, each part as its chapter of the NestJS documentation sets it up: two
 * HTTP routes, a Kafka event handler, a BullMQ processor, the bikes on TypeORM behind the Redis
 * store of the cache manager, and a cron job every two seconds. None of it names a metric.
 */
@Module({
  imports: [
    TypeOrmModule.forRoot({ type: 'postgres', ...ENV.database, entities: [Bike] }),
    TypeOrmModule.forFeature([Bike]),
    CacheModule.register({
      stores: [createKeyv(ENV.cache.url, { namespace: ENV.cache.prefix })],
    }),
    BullModule.forRoot({ connection: ENV.queue.connection, prefix: ENV.queue.prefix }),
    BullModule.registerQueue({ name: RECEIPTS }),
    ScheduleModule.forRoot(),
    ClientsModule.register([
      {
        name: 'SHOP_EVENTS',
        transport: Transport.KAFKA,
        options: {
          client: { clientId: 'shop', brokers: ENV.kafkaBrokers },
          producerOnlyMode: true,
        },
      },
    ]),
  ],
  controllers: [BikesController, OrdersController, SeenController, StockHandler],
  providers: [BikesService, ReceiptProcessor, Seen],
})
export class ShopModule {}
