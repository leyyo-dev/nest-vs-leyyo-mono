// The `@nestjs/observe` row, wired as its quick start: the module first in the imports and the
// instrument passed to `NestFactory.create()`. The agent sends what it records to a collector
// (`OBSERVE_ENDPOINT`; the hosted one needs `OBSERVE_APP_KEY` and `OBSERVE_APP_SECRET`, which this
// repository never sets); it serves no route of its own.
import { Module, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ObserveInstrument, ObserveModule } from './observe/observe.ts';
import { connectKafka } from './shop/kafka.ts';
import { ShopModule } from './shop/shop.module.ts';

/** The shop with the agent. */
@Module({ imports: [ObserveModule.forRoot({ serviceId: 'velo-shop' }), ShopModule] })
class ObserveShopModule {}

// The quick start writes `{ instrument: ObserveInstrument }`; the hook's type allows `undefined`,
// which `exactOptionalPropertyTypes` of this repository refuses, so the options are built first.
const options = ObserveInstrument === undefined ? {} : { instrument: ObserveInstrument };
// eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment -- Nest's options are a plain object, as the quick start passes them
const app = await NestFactory.create(ObserveShopModule, options);
app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
app.enableShutdownHooks();
await connectKafka(app);
await app.listen(Number(process.env['PORT'] ?? 7262), '127.0.0.1');
