import { Reflector } from '@nestjs/core';

/** What `@Export` takes. */
export interface ExportOptions {
  readonly format: 'csv' | 'json';
}

/** Marks a method as a file the back office can download; a method is a report or an export. */
export const Export = Reflector.createDecorator<ExportOptions>();
