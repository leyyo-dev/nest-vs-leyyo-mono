import {
  ConfigurableModuleBuilder,
  Inject,
  Injectable,
  Module,
  type OnModuleInit,
} from '@nestjs/common';

/** What the application gives the price list. */
export interface PricesOptions {
  /** The currency of every price. */
  currency: string;
}

const { ConfigurableModuleClass, MODULE_OPTIONS_TOKEN } =
  new ConfigurableModuleBuilder<PricesOptions>().setClassMethodName('forRoot').build();

/** How often a price list connected in this process: the stand-in of a pool's connections. */
export const pricesConnections = { count: 0 };

/** The price list of the shop, a package of another team on `@nestjs/common`. */
@Injectable()
export class PriceService implements OnModuleInit {
  constructor(@Inject(MODULE_OPTIONS_TOKEN) private readonly _options: PricesOptions) {}

  /** Connects to the price list once the module is ready. */
  async onModuleInit(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 10));
    pricesConnections.count += 1;
  }

  /** The price of a model, in the currency of the options. */
  price(model: string): { model: string; price: number; currency: string } {
    return { model, price: model.length * 100, currency: this._options.currency };
  }
}

/** The price list as a configurable module: `forRoot` and `forRootAsync` of the builder. */
@Module({ providers: [PriceService], exports: [PriceService] })
export class PricesModule extends ConfigurableModuleClass {}
