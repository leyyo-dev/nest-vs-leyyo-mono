import { InjectQueue } from '@nestjs/bullmq';
import { Body, Controller, HttpCode, Inject, Post, type OnModuleInit } from '@nestjs/common';
import { ClientKafka } from '@nestjs/microservices';
import { Queue } from 'bullmq';
import { ORDER_PLACED, RECEIPTS } from '../shop/env.ts';
import { OrderPlacedDto } from './order-placed.dto.ts';

/** The orders over HTTP. */
@Controller('orders')
export class OrdersController implements OnModuleInit {
  constructor(
    @Inject('SHOP_EVENTS') private readonly events: ClientKafka,
    @InjectQueue(RECEIPTS) private readonly receipts: Queue,
  ) {}

  /** Connects the producer, as the documentation does. */
  async onModuleInit(): Promise<void> {
    await this.events.connect();
  }

  /** Places an order: publishes its event on Kafka and adds its receipt to the queue. */
  @Post()
  @HttpCode(204)
  async place(@Body() input: OrderPlacedDto): Promise<void> {
    this.events.emit(ORDER_PLACED, { key: String(input.bikeId), value: input });
    await this.receipts.add('send', input);
  }
}
