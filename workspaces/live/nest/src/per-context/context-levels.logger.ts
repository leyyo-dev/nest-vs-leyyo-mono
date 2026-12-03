import { ConsoleLogger, type LogLevel } from '@nestjs/common';

/**
 * What a team writes to get a level per context: a `ConsoleLogger` that asks a table of its own
 * before every line. The context of a line is the last parameter `Logger` passes.
 */
export class ContextLevelsLogger extends ConsoleLogger {
  private static readonly _levels = new Map<string, readonly LogLevel[]>();

  /** Sets the levels one context writes; no levels gives it back to the logger's own. */
  static setLevels(context: string, levels: readonly LogLevel[] | undefined): void {
    if (levels === undefined) {
      this._levels.delete(context);
    } else {
      this._levels.set(context, levels);
    }
  }

  /** Writes a `debug` line when the table of its context allows it. */
  override debug(message: unknown, ...rest: unknown[]): void {
    if (this._allows('debug', rest)) {
      super.debug(message, ...rest);
    }
  }

  /** Writes a `log` line when the table of its context allows it. */
  override log(message: unknown, ...rest: unknown[]): void {
    if (this._allows('log', rest)) {
      super.log(message, ...rest);
    }
  }

  /** Writes a `warn` line when the table of its context allows it. */
  override warn(message: unknown, ...rest: unknown[]): void {
    if (this._allows('warn', rest)) {
      super.warn(message, ...rest);
    }
  }

  /** Writes a `error` line when the table of its context allows it. */
  override error(message: unknown, ...rest: unknown[]): void {
    if (this._allows('error', rest)) {
      super.error(message, ...rest);
    }
  }

  private _allows(level: LogLevel, rest: readonly unknown[]): boolean {
    const context = rest.at(-1);
    const levels =
      typeof context === 'string' ? ContextLevelsLogger._levels.get(context) : undefined;
    return levels === undefined || levels.includes(level);
  }
}
