import { Fqn, Injectable } from '@leyyo/core';
import { Kafka, Partitioners } from 'kafkajs';
import { FQN } from '../leyyo/namespace.ts';

/** Events of the shop for other services, with KafkaJS; the producer is made, never connected. */
@Fqn(FQN)
@Injectable()
export class EventsService {
  private readonly _kafka = new Kafka({ clientId: 'velo-shop', brokers: ['127.0.0.1:9092'] });

  /** Makes a producer; it would connect on its first send. */
  producer(): string {
    this._kafka.producer({ createPartitioner: Partitioners.DefaultPartitioner });
    return 'producer made';
  }
}
