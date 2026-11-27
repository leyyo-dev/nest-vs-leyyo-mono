import { Injectable } from '@nestjs/common';
import { stringify } from 'yaml';

/** The public config of the shop, as YAML with yaml. */
@Injectable()
export class ConfigService {
  /** The config as a YAML document. */
  document(): string {
    return stringify({ shop: { city: 'Izmir', currencies: ['EUR', 'TRY'] } });
  }
}
