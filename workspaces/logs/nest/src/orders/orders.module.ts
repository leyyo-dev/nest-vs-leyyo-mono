import { HttpModule } from '@nestjs/axios';
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { KAFKA_BROKERS } from '../shop/topics.ts';
import { OrderService } from './order.service.ts';
import { OrdersController } from './orders.controller.ts';

/**
 * The orders service: the stock service is at `STOCK_REMOTE_BASE_URL`, the key of the tokens is
 * `JWT_SECRET`, the events go to Kafka through a producer client.
 */
@Module({
  imports: [
    JwtModule.register({ global: true, secret: process.env['JWT_SECRET'] ?? '' }),
    HttpModule.register({
      baseURL: process.env['STOCK_REMOTE_BASE_URL'] ?? 'http://127.0.0.1:7264',
      timeout: Number(process.env['STOCK_REMOTE_TIMEOUT_MS'] ?? 3000),
    }),
    ClientsModule.register([
      {
        name: 'SHOP_EVENTS',
        transport: Transport.KAFKA,
        options: { client: { clientId: 'orders', brokers: KAFKA_BROKERS }, producerOnlyMode: true },
      },
    ]),
  ],
  controllers: [OrdersController],
  providers: [OrderService],
})
export class OrdersModule {}
