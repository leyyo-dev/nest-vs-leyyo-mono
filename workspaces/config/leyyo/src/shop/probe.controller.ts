import { config, InjectLogger, NoInput, Output, type Logger } from '@leyyo/core';
import { Get, Post } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import {
  ConfigProbeDto,
  DoneDto,
  EnvProbeDto,
  type ConfigProbe,
  type Done,
  type EnvProbe,
} from './probe.dto.ts';
import { ShopConfig } from './shop.config.ts';

/** A value as the scenarios compare it: its type at run time and its JSON. */
const describe = (value: unknown): string => `${typeof value}:${JSON.stringify(value)}`;

/** Routes only the scenarios call: what the application holds of its config. */
@Controller({ path: '/probe' })
@Public()
export class ProbeController {
  @InjectLogger()
  private accessor _log!: Logger;

  /** Every plain value of the section with its type at run time. */
  @Get('/config')
  @NoInput()
  @Output(ConfigProbeDto)
  values(): ConfigProbe {
    const shop = config.get(ShopConfig);
    return {
      port: typeof shop.port,
      isPreview: describe(shop.isPreview),
      pageSize: describe(shop.pageSize),
      currency: describe(shop.currency),
      supplierUrl: describe(shop.supplierUrl),
      cacheTtlMs: describe(shop.cacheTtlMs),
    };
  }

  /** The `SHOP_*` keys of `process.env` now. */
  @Get('/env')
  @NoInput()
  @Output(EnvProbeDto)
  env(): EnvProbe {
    const shop = config.get(ShopConfig);
    const keys = Object.keys(process.env)
      .filter((k) => k.startsWith('SHOP_'))
      .sort();
    const lengths = [shop.dbPassword, shop.supplierKey, shop.mailKey].map((v) => v?.length ?? 0);
    return { keys, lengths };
  }

  /** A config dump: the section through the logger. */
  @Post('/dump')
  @NoInput()
  @Output(DoneDto)
  dump(): Done {
    this._log.info('shop config', config.get(ShopConfig));
    return { done: 'dump' };
  }
}
