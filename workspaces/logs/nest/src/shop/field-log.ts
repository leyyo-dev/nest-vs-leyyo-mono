import type { Logger } from '@nestjs/common';

/** Where a log call puts its fields. */
type FieldPlace = 'in-message' | 'after-message';

/**
 * A log line with fields, written in the place the logger of the row documents: nestjs-pino takes
 * one object with the message in it (`in-message`); the "Logger" page of NestJS gives
 * `ConsoleLogger` the message first and the fields as the next argument (`after-message`).
 * `in-message` is how the topic was first written for both loggers; the entry points of the
 * documented JSON row switch it before the first line. An application with one logger writes the
 * call of that logger directly.
 */
class FieldLog {
  place: FieldPlace = 'in-message';

  /** Writes `message` at `log` with its fields. */
  write(logger: Logger, message: string, fields: Readonly<Record<string, unknown>>): void {
    if (this.place === 'in-message') {
      logger.log({ message, ...fields });
    } else {
      logger.log(message, fields);
    }
  }
}

/** The one switch of the services. */
export const fieldLog = new FieldLog();
