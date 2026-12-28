// With `fieldResolverEnhancers: ['guards']`, so the guards of field resolvers run.
import { bootstrap } from '@leyyo/vs-nest-shared/nest';
import { AppModule } from './app.module.ts';

await bootstrap(AppModule.of({ hasFieldGuards: true }));
