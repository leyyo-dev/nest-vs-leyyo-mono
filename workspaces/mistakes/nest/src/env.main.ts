// Mistake 6: the shop reads `SHOP_CURRENCY` (required) and `SHOP_MAX_ITEMS` (an integer); the run leaves one out or sets it wrong. Checked with `class-validator`.
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { AppModule } from './env/app.module.ts';

await bootstrap(AppModule);
