// The entry point: the module imported without `forRoot`, so without the function.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { RoundingMissingShopModule } from './rounding.ts';

await bootstrap(RoundingMissingShopModule);
