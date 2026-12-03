import { Controller, Get, Inject, Logger, Post } from '@nestjs/common';
import { ConfigService, type ConfigType } from '@nestjs/config';
import { shopConfig } from './shop.config.ts';

/** A value as the scenarios compare it: its type at run time and its JSON. */
const describe = (value: unknown): string => `${typeof value}:${JSON.stringify(value)}`;

/** Routes only the scenarios call: what the application holds of its config. */
@Controller('probe')
export class ProbeController {
  private readonly logger = new Logger(ProbeController.name);

  constructor(
    private readonly configService: ConfigService,
    @Inject(shopConfig.KEY) private readonly shop: ConfigType<typeof shopConfig>,
  ) {}

  /** Every plain value with its type at run time: through `ConfigService`, and through the namespace. */
  @Get('config')
  values(): Record<string, string> {
    const port = this.configService.get<number>('SHOP_PORT');
    const isPreview = this.configService.get<boolean>('SHOP_IS_PREVIEW');
    const pageSize = this.configService.get<number>('SHOP_PAGE_SIZE');
    const pageSizeOr = this.configService.get<number>('SHOP_PAGE_SIZE', 20);
    const currency = this.configService.get<'EUR' | 'TRY'>('SHOP_CURRENCY');
    const supplierUrl = this.configService.get<string>('SHOP_SUPPLIER_URL');
    const cacheTtlMs = this.configService.get<number>('SHOP_CACHE_TTL_MS');
    return {
      port: typeof port,
      isPreview: describe(isPreview),
      // What a handler does with it: `if (isPreview)`.
      isPreviewTaken: describe(isPreview ? 'preview' : 'season'),
      pageSize: describe(pageSize),
      pageSizeOr: describe(pageSizeOr),
      // What a handler does with it: the first row of the second page.
      secondPage: describe(pageSizeOr + 1),
      currency: describe(currency),
      supplierUrl: describe(supplierUrl),
      cacheTtlMs: describe(cacheTtlMs),
      namespaceIsPreview: describe(this.shop.isPreview),
      namespacePageSize: describe(this.shop.pageSize),
      namespaceCacheTtlMs: describe(this.shop.cacheTtlMs),
    };
  }

  /** A key misspelled where it is read: flat, dotted into the namespace, and with a default. */
  @Get('typo')
  typo(): Record<string, string> {
    return {
      flat: describe(this.configService.get<number>('SHOP_PAGE_SZIE')),
      dotted: describe(this.configService.get<number>('shop.pageSzie')),
      withDefault: describe(this.configService.get<number>('SHOP_PAGE_SZIE', 20)),
    };
  }

  /** The same misspelled key read with `getOrThrow`. */
  @Get('typo-throw')
  typoThrow(): Record<string, string> {
    return { flat: describe(this.configService.getOrThrow<number>('SHOP_PAGE_SZIE')) };
  }

  /** The `SHOP_*` keys of `process.env` now, and how long the three keys are as the application holds them. */
  @Get('env')
  env(): { keys: string[]; lengths: number[] } {
    const keys = Object.keys(process.env)
      .filter((k) => k.startsWith('SHOP_'))
      .sort();
    const lengths = [this.shop.dbPassword, this.shop.supplierKey, this.shop.mailKey].map(
      (v) => v?.length ?? 0,
    );
    return { keys, lengths };
  }

  /** A config dump: the namespace through the logger. */
  @Post('dump')
  dump(): { done: string } {
    this.logger.log({ msg: 'shop config', ...this.shop });
    return { done: 'dump' };
  }
}
