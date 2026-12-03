// The entry point: two `Address` classes, each with the FQN of its folder
// (`velo.shop.billing.Address`, `velo.shop.shipping.Address`).
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './shop/api-doc-setup.service.ts';
import './billing/billing.controller.ts';
import './billing/invoice.producer.ts';
import './shipping/shipping.controller.ts';
import './shipping/parcel.producer.ts';
import { lifecycle } from '@leyyo/core';
import { BROKER_KAFKA_CONFIG, BrokerKafka } from '@leyyo/broker-kafka';

// The producers publish on Kafka (BROKER_KAFKA_*); the broker opens on the first publish.
BrokerKafka.configure(BROKER_KAFKA_CONFIG);

await lifecycle.start();
