// The entry point: two feature modules on the price list configured once in a core module.
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { TwoFeaturesOnceModule } from './two-features-once.ts';

await bootstrap(TwoFeaturesOnceModule);
