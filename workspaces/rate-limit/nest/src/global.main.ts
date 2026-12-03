// The entry point of the first recipe alone: `ThrottlerGuard` bound once as `APP_GUARD`, with no
// guard of its own on the resolver, the gateway or the gRPC controller.
import { bootstrapTransports } from './shop/bootstrap-transports.ts';
import { AppModule } from './global/app.module.ts';

await bootstrapTransports(AppModule);
