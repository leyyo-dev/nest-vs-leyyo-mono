import { Reflector } from '@nestjs/core';

/** The roles that may call a class or a method. */
export const Roles = Reflector.createDecorator<readonly string[]>();
