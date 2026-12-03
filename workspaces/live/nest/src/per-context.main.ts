// The shop with a hand-written logger that keeps a level per context, and its route.
import { PerContextAppModule } from './per-context/app.module.ts';
import { ContextLevelsLogger } from './per-context/context-levels.logger.ts';
import { start } from './shop/start.ts';

await start(PerContextAppModule, (app) => {
  app.useLogger(new ContextLevelsLogger());
});
