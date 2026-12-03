// The entry point of the documented row: the special columns of TypeORM (`@CreateDateColumn`,
// `@UpdateDateColumn`, `@VersionColumn`) and no history.
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { PlainAppModule } from './plain/app.module.ts';

await bootstrap(PlainAppModule);
