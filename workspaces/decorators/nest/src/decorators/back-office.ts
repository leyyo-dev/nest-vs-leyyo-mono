import { Export } from './export.decorator.ts';
import { Report } from './report.decorator.ts';

/** The decorators that mark what the back office can run, by the name the lookup gives them. */
export const BACK_OFFICE = { Report, Export } as const;
