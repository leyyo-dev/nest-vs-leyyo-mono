import { Injectable, OnReady, registry } from '@leyyo/core';
import { Audited } from '../decorators/audited.ts';
import { BACK_OFFICE } from '../decorators/report.ts';
import { Roles } from '../decorators/roles.ts';
import type { DecoratorUse } from './decorator-use.ts';

/** What the start found: the audited classes, the back-office methods, the uses of `@Roles`. */
@Injectable()
export class DecoratorIndex {
  /** The names of the classes that carry `@Audited`. */
  audited: readonly string[] = [];
  /** The methods that carry a decorator of the back-office category, with its options. */
  backOffice: readonly DecoratorUse[] = [];
  /** The uses of `@Roles` and of its aliases. */
  roles: readonly DecoratorUse[] = [];

  /** Reads the registry once, when the application is ready. */
  @OnReady()
  build(): void {
    this.audited = registry.classesBy(Audited).map((c) => c.name);
    const marked = new Set(
      registry.definitions({ category: BACK_OFFICE }).flatMap((d) => registry.classesBy(d)),
    );
    this.backOffice = [...marked].flatMap((cls) =>
      registry.decoratorsOf(cls, { category: BACK_OFFICE, kind: 'method' }).map((d) => ({
        className: cls.name,
        member: d.member,
        decorator: d.def.fqn,
        ...(d.options as object),
      })),
    );
    this.roles = registry.classesBy(Roles).flatMap((cls) =>
      registry.decoratorsOf(cls, { def: Roles }).map((d) => ({
        className: cls.name,
        ...(d.member === undefined ? {} : { member: d.member }),
        decorator: d.def.fqn,
        roles: d.options as readonly string[],
      })),
    );
  }
}
