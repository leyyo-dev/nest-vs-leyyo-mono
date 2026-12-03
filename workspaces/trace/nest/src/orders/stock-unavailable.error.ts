/** The stock server did not answer: no HTTP exception, so alone it answers a 500. */
// eslint-disable-next-line no-restricted-syntax -- a NestJS application has no error base class of its own
export class StockUnavailableError extends Error {
  constructor(
    readonly params: Readonly<Record<string, unknown>>,
    options?: ErrorOptions,
  ) {
    super('The stock store is unavailable', options);
    this.name = 'StockUnavailableError';
  }
}
