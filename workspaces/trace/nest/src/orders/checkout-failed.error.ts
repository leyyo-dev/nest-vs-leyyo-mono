/** The checkout failed for a reason inside the shop: no HTTP exception, so it answers a 500. */
// eslint-disable-next-line no-restricted-syntax -- a NestJS application has no error base class of its own
export class CheckoutFailedError extends Error {
  constructor(
    readonly params: Readonly<Record<string, unknown>>,
    options?: ErrorOptions,
  ) {
    super('Checkout failed', options);
    this.name = 'CheckoutFailedError';
    // `SHOP_ERROR_FLAT=true`: the params also as own fields of the error, the form the JSON
    // logger of NestJS writes (it keeps the primitive own properties, as it keeps `code`).
    if (process.env['SHOP_ERROR_FLAT'] === 'true') {
      Object.assign(this, params);
    }
  }
}
