// The entry point of the undocumented try: `@UseGuards(ThrottlerGuard)` on the gRPC controller.
import { bootstrapTransports } from './shop/bootstrap-transports.ts';
import { AppModule } from './grpc-guard/app.module.ts';

await bootstrapTransports(AppModule);
