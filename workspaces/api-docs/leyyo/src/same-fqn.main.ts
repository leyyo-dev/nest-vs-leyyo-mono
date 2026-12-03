// The two `Address` classes with `@Fqn(FQN)`, the namespace and the class name: both ask for
// `velo.shop.Address`.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './shop/api-doc-setup.service.ts';
import './same-fqn/billing/billing.controller.ts';
import './same-fqn/billing/invoice.producer.ts';
import './same-fqn/shipping/shipping.controller.ts';
import './same-fqn/shipping/parcel.producer.ts';
import { lifecycle } from '@leyyo/core';
import { BROKER_KAFKA_CONFIG, BrokerKafka } from '@leyyo/broker-kafka';

// The producers publish on Kafka (BROKER_KAFKA_*); the broker opens on the first publish.
BrokerKafka.configure(BROKER_KAFKA_CONFIG);

await lifecycle.start();
