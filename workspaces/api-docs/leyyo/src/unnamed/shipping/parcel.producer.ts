import { Fqn, Input } from '@leyyo/core';
import { Producer, Publish, published, type ProduceOptions } from '@leyyo/broker';
import { ParcelSent } from './parcel-sent.ts';
import { FQN } from '../../shop/namespace.ts';

/** Publishes the events of the parcels. */
@Producer()
@Fqn(FQN.of('unnamed.ParcelProducer'))
export class ParcelProducer {
  /** Publishes a sent parcel. */
  @Publish('shop.parcel-sent')
  @Input(ParcelSent)
  sent(data: ParcelSent, options?: ProduceOptions): Promise<void> {
    return published(data, options);
  }
}
