/** The shelf server did not answer: no HTTP exception, so it answers a 500. */
// eslint-disable-next-line no-restricted-syntax -- a NestJS application has no error base class of its own
export class ShelfUnavailableError extends Error {
  constructor(
    readonly params: Readonly<Record<string, unknown>>,
    options?: ErrorOptions,
  ) {
    super('The shelf is unavailable', options);
    this.name = 'ShelfUnavailableError';
  }
}
