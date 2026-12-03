import { applyDecorators } from '@nestjs/common';
import { Report, type ReportOptions } from '../../../decorators/report.decorator.ts';
import { Roles } from '../../../decorators/roles.decorator.ts';

/** `@Report` with the type of a method decorator as the result of its function. */
export const TypedReport = (options: ReportOptions): MethodDecorator => Report(options);

/** `@AdminOnly` with the type of a method decorator as the result of its function. */
export const TypedAdminOnly = (): MethodDecorator => applyDecorators(Roles(['admin']));
