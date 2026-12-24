import { HttpModule } from '@nestjs/axios';
import { Module } from '@nestjs/common';
import { ResilienceModule } from '@nestjs/resilience';
import { QuotesController } from './quotes/quotes.controller.ts';
import { ReservationsController } from './quotes/reservations.controller.ts';
import { WarehouseClient } from './warehouse/warehouse.client.ts';
import { warehouseOptions } from './warehouse/warehouse.options.ts';

const timeout = warehouseOptions.timeoutMs;
const retry = { attempts: 3, backoff: { delay: warehouseOptions.retryDelayMs } };

/**
 * The quote desk; the warehouse service is at `WAREHOUSE_BASE_URL`. One preset per row of the
 * topic, each with one more stage than the one before; the numbers of the breaker are those of
 * the Leyyo client (`failureRate: 0.5`, `windowSize: 10`, `minimumCalls: 4`, `halfOpenCalls: 2`).
 */
@Module({
  imports: [
    HttpModule.register({ baseURL: warehouseOptions.baseUrl }),
    ResilienceModule.forRoot({
      presets: {
        // A preset whose time limit was forgotten: the package gives none of its own.
        'warehouse-forgotten': { retry },
        'warehouse-timeout': { timeout },
        'warehouse-retry': { timeout, retry },
        warehouse: {
          timeout,
          retry,
          circuitBreaker: {
            failureRateThreshold: 50,
            slidingWindow: { type: 'count', size: 10 },
            minimumCalls: 4,
            halfOpenMaxCalls: 2,
            openDuration: warehouseOptions.openMs,
          },
        },
      },
    }),
  ],
  controllers: [QuotesController, ReservationsController],
  providers: [WarehouseClient],
})
export class AppModule {}
