import type { ReflectableDecorator } from '@nestjs/core';

/** A decorator of the shop by the name its messages use. */
export interface NamedDecorator {
  readonly name: string;
  readonly decorator: { readonly KEY: string };
}

const fail = (message: string): never => {
  // eslint-disable-next-line no-restricted-syntax -- a NestJS application throws native errors
  throw new Error(message);
};

/**
 * A method decorator that writes what `decorator` writes and refuses, as the class is defined, a
 * second use on one method and a use next to a decorator it conflicts with. Each side of a
 * conflict names the other, since the one written lower runs first.
 */
export const checkedMethod =
  <T>(
    name: string,
    decorator: ReflectableDecorator<T>,
    conflicts: readonly NamedDecorator[] = [],
  ): ((options: T) => MethodDecorator) =>
  (options) =>
  (target, member, descriptor) => {
    const handler = descriptor.value as object;
    const where = `${target.constructor.name}.${String(member)}`;
    if (Reflect.hasOwnMetadata(decorator.KEY, handler)) {
      fail(`@${name} can be used only once on ${where}`);
    }
    for (const other of conflicts) {
      if (Reflect.hasOwnMetadata(other.decorator.KEY, handler)) {
        fail(`@${name} and @${other.name} cannot be used together: ${where}`);
      }
    }
    decorator(options)(target, member, descriptor);
  };
