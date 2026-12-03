/** The checkout failed for a reason inside the shop: no HTTP exception, so it answers a 500. */
// eslint-disable-next-line no-restricted-syntax -- a NestJS application has no error base class of its own
export class CheckoutFailedError extends Error {
  constructor(
    readonly params: Readonly<Record<string, unknown>>,
    options?: ErrorOptions,
  ) {
    super('Checkout failed', options);
    this.name = 'CheckoutFailedError';
  }
}
