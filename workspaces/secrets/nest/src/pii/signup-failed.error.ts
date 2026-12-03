/** The signup failed for a reason inside the shop: no HTTP exception, so it answers a 500. */
// eslint-disable-next-line no-restricted-syntax -- a NestJS application has no error base class of its own
export class SignupFailedError extends Error {
  constructor(options?: ErrorOptions) {
    super('Signup failed', options);
    this.name = 'SignupFailedError';
  }
}
