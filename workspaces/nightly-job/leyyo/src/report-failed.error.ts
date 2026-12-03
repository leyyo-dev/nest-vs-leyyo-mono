import { BaseError, Fqn } from '@leyyo/core';
import { FQN } from './namespace.ts';

/** The nightly report could not be sent. */
@Fqn(FQN.of('ReportFailedError'))
export class ReportFailedError extends BaseError {}
