import { Reflector } from '@nestjs/core';

/** The roles a route asks for, as the documentation's authorization chapter declares it. */
export const Roles = Reflector.createDecorator<string[]>();
