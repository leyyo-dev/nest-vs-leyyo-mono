import { Module } from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { PrometheusModule } from '@willsoto/nestjs-prometheus';
import { AppModule } from '../app.module.ts';
import { MetricsInterceptor } from './metrics.interceptor.ts';
import { SHOP_METRICS } from './shop-metrics.ts';

/** The window of the limit: `THROTTLE_TTL_MS`, a minute by default. */
const TTL_MS = Number(process.env['THROTTLE_TTL_MS'] ?? 60_000);

/**
 * The shop with the rate limit of the documentation (`@nestjs/throttler`, 100 calls a window per
 * address, as the global guard) and with a `/metrics` endpoint (`@willsoto/nestjs-prometheus`,
 * the community package) filled by the team's interceptor.
 */
@Module({
  imports: [
    AppModule,
    ThrottlerModule.forRoot([{ ttl: TTL_MS, limit: 100 }]),
    PrometheusModule.register(),
  ],
  providers: [
    ...SHOP_METRICS,
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_INTERCEPTOR, useClass: MetricsInterceptor },
  ],
})
export class EquippedModule {}
