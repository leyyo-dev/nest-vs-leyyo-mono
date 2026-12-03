// The entry point: `@nestjs/throttler` with a guard per transport, as its documentation writes
// them: `ThrottlerGuard` on the controller, `GqlThrottlerGuard` on the resolver,
// `WsThrottlerGuard` on the gateway; nothing for gRPC, which the documentation does not name.
import { bootstrapTransports } from './shop/bootstrap-transports.ts';
import { AppModule } from './per-transport/app.module.ts';

await bootstrapTransports(AppModule);
