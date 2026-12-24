/** The warehouse did not answer, as its client throws it: no HTTP exception, an error of the call. */
// eslint-disable-next-line no-restricted-syntax -- a NestJS application has no error base class of its own
export class WarehouseDownError extends Error {
  constructor() {
    super('warehouse down');
    this.name = 'WarehouseDownError';
  }
}
