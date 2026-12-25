/** The stock server did not answer: no HTTP exception, so alone it answers a 500. */
// eslint-disable-next-line no-restricted-syntax -- a NestJS application has no error base class of its own
export class StockUnavailableError extends Error {
  constructor(
    readonly params: Readonly<Record<string, unknown>>,
    options?: ErrorOptions,
  ) {
    super('The stock store is unavailable', options);
    this.name = 'StockUnavailableError';
    // `SHOP_ERROR_FLAT=true`: the params also as own fields of the error, the form the JSON
    // logger of NestJS writes (it keeps the primitive own properties, as it keeps `code`).
    if (process.env['SHOP_ERROR_FLAT'] === 'true') {
      Object.assign(this, params);
    }
  }
}
