// The entry point: the shop publishes and consumes its events on Kafka (`BROKER_KAFKA_*`). Leyyo
// creates the topics and their dead-letter topics itself.
import './leyyo/guard.ts';
import './app-setup.service.ts';
import './events.controller.ts';
import './shop.listeners.ts';
import { lifecycle } from '@leyyo/core';
import { BROKER_KAFKA_CONFIG, BrokerKafka } from '@leyyo/broker-kafka';

BrokerKafka.configure(BROKER_KAFKA_CONFIG);

await lifecycle.start();
