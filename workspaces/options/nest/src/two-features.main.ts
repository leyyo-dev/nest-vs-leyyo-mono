// The entry point: two feature modules that each import the configured price list.
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { TwoFeaturesModule } from './two-features.ts';

await bootstrap(TwoFeaturesModule);
