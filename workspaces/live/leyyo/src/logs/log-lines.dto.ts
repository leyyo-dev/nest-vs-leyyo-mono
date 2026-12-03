import { Field, Fqn } from '@leyyo/core';
import { Path } from '@leyyo/common-http';
import { FQN } from '../shop/namespace.ts';

/** `GET /logs/:run`: the mark the written lines carry. */
@Fqn(FQN.of('LogRun'))
export class LogRunDto {
  @Path()
  @Field('leyyo.core.PlainText')
  run!: string;
}

/** What `GET /logs/:run` answers: the loggers that were asked to write. */
export interface LogLines {
  readonly run: string;
  readonly loggers: readonly string[];
}

/** The answer of `GET /logs/:run` on the wire. */
@Fqn(FQN.of('LogLines'))
export class LogLinesDto {
  @Field('leyyo.core.PlainText')
  run!: string;
  @Field('leyyo.core.PlainText[]')
  loggers!: string[];
}
