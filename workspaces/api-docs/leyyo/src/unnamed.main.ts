// The two `Address` classes as first written: no `@Fqn` on either.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './shop/api-doc-setup.service.ts';
import './unnamed/billing/billing.controller.ts';
import './unnamed/billing/invoice.producer.ts';
import './unnamed/shipping/shipping.controller.ts';
import './unnamed/shipping/parcel.producer.ts';
import { lifecycle } from '@leyyo/core';
import { BROKER_KAFKA_CONFIG, BrokerKafka } from '@leyyo/broker-kafka';

// The producers publish on Kafka (BROKER_KAFKA_*); the broker opens on the first publish.
BrokerKafka.configure(BROKER_KAFKA_CONFIG);

await lifecycle.start();
