// Decorated classes that are in no module: a plain class with `@Audited`, one with only `@Report`
// on a method.
import './outside/price-list.ts';
import './outside/tour-guide.ts';
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { AppModule } from './baseline/app.module.ts';

await bootstrap(AppModule);
