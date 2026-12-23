// The entry point: two feature modules that each import the configured price list.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { TwoFeaturesModule } from './two-features.ts';

await bootstrap(TwoFeaturesModule);
