/** The store could not write: no HTTP exception, so the default filter answers a 500. */
// eslint-disable-next-line no-restricted-syntax -- a NestJS application has no error base class of its own
export class StoreWriteError extends Error {
  constructor(
    readonly params: Readonly<Record<string, unknown>>,
    options?: ErrorOptions,
  ) {
    super('The store could not write', options);
    this.name = 'StoreWriteError';
  }
}
