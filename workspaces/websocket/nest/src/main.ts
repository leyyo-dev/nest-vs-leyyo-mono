// The entry point: live news over WebSocket (`/ws` on the same port), on the `ws` adapter of
// `@nestjs/platform-ws`.
import { WsAdapter } from '@nestjs/platform-ws';
import { bootstrap } from '@leyyo/nest-vs-leyyo-shared/nest';
import { NewsModule } from './news.module.ts';

await bootstrap(NewsModule, (app) => {
  app.useWebSocketAdapter(new WsAdapter(app));
});
