// Service B with `Scope.REQUEST`: `POST /stock/reservations` and the event on Kafka.
import { bootstrapStock } from './shop/bootstrap-stock.ts';
import { StockModule } from './scoped/stock.module.ts';

await bootstrapStock(StockModule);
