import { Fqn, Injectable } from '@leyyo/core';
import { stringify } from 'yaml';
import { FQN } from '../leyyo/namespace.ts';

/** The public config of the shop, as YAML with yaml. */
@Fqn(FQN)
@Injectable()
export class ConfigService {
  /** The config as a YAML document. */
  document(): string {
    return stringify({ shop: { city: 'Izmir', currencies: ['EUR', 'TRY'] } });
  }
}
