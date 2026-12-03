// Service B with nestjs-cls: its middleware over HTTP, its interceptor on the gRPC controller.
import { bootstrapStock } from './shop/bootstrap-stock.ts';
import { StockModule } from './cls/stock.module.ts';

await bootstrapStock(StockModule);
