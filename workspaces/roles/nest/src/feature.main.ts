// The entry point of the row "a guard of a feature module" (A20): the guards are listed as
// `APP_GUARD` in the staff module only, and the catalogue of another module has none.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { FeatureAppModule } from './feature/app.module.ts';

await bootstrap(FeatureAppModule);
