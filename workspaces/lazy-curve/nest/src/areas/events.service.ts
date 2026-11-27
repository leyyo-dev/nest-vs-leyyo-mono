import { Injectable } from '@nestjs/common';
import { Kafka, Partitioners } from 'kafkajs';

/** Events of the shop for other services, with KafkaJS; the producer is made, never connected. */
@Injectable()
export class EventsService {
  private readonly _kafka = new Kafka({ clientId: 'velo-shop', brokers: ['127.0.0.1:9092'] });

  /** Makes a producer; it would connect on its first send. */
  producer(): string {
    this._kafka.producer({ createPartitioner: Partitioners.DefaultPartitioner });
    return 'producer made';
  }
}
