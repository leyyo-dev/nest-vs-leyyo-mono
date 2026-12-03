/** The store is not reachable: no HTTP exception, so the default filter answers a 500. */
// eslint-disable-next-line no-restricted-syntax -- a NestJS application has no error base class of its own
export class StoreDownError extends Error {
  constructor(
    message: string,
    readonly params: Readonly<Record<string, unknown>> = {},
  ) {
    super(message);
    this.name = 'StoreDownError';
  }
}
