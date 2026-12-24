/** Where the warehouse service is and how the shop protects itself from it (`WAREHOUSE_*`). */
export const warehouseOptions = {
  baseUrl: process.env['WAREHOUSE_BASE_URL'] ?? 'http://127.0.0.1:7263',
  timeoutMs: Number(process.env['WAREHOUSE_TIMEOUT_MS'] ?? 2000),
  retryDelayMs: Number(process.env['WAREHOUSE_RETRY_DELAY_MS'] ?? 200),
  openMs: Number(process.env['WAREHOUSE_OPEN_MS'] ?? 10_000),
};
