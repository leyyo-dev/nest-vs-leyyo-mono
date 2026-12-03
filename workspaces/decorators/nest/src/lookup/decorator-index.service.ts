import { Injectable, type OnModuleInit } from '@nestjs/common';
import { DiscoveryService, MetadataScanner, Reflector } from '@nestjs/core';
import { Audited } from '../decorators/audited.decorator.ts';
import { BACK_OFFICE } from '../decorators/back-office.ts';
import { Roles } from '../decorators/roles.decorator.ts';
import type { DecoratorUse } from './decorator-use.ts';

/** What the start found: the audited classes, the back-office methods, the uses of `@Roles`. */
@Injectable()
export class DecoratorIndex implements OnModuleInit {
  /** The names of the classes that carry `@Audited`. */
  audited: readonly string[] = [];
  /** The methods that carry a decorator of the back office, with its options. */
  backOffice: readonly DecoratorUse[] = [];
  /** The uses of `@Roles` and of the decorators made from it. */
  roles: readonly DecoratorUse[] = [];

  constructor(
    private readonly discovery: DiscoveryService,
    private readonly scanner: MetadataScanner,
    private readonly reflector: Reflector,
  ) {}

  /** Reads the modules once, when they are initialized. */
  onModuleInit(): void {
    this.audited = [
      ...this.discovery.getProviders({ metadataKey: Audited.KEY }),
      ...this.discovery.getControllers({ metadataKey: Audited.KEY }),
    ].map((wrapper) => wrapper.name as string);

    const backOffice: DecoratorUse[] = [];
    const roles: DecoratorUse[] = [];
    for (const wrapper of [...this.discovery.getProviders(), ...this.discovery.getControllers()]) {
      const instance = wrapper.instance as object | null | undefined;
      if (typeof wrapper.metatype !== 'function' || typeof instance !== 'object' || !instance) {
        continue;
      }
      const className = wrapper.metatype.name;
      const classRoles = this.reflector.get(Roles, wrapper.metatype) as
        readonly string[] | undefined;
      if (classRoles) {
        roles.push({ className, decorator: 'Roles', roles: classRoles });
      }
      const prototype = Object.getPrototypeOf(instance) as Record<string, () => unknown>;
      for (const member of this.scanner.getAllMethodNames(prototype)) {
        const handler = prototype[member];
        if (!handler) {
          continue;
        }
        for (const [decorator, definition] of Object.entries(BACK_OFFICE)) {
          const options = this.reflector.get(definition, handler) as object | undefined;
          if (options) {
            backOffice.push({ className, member, decorator, ...options });
          }
        }
        const memberRoles = this.reflector.get(Roles, handler) as readonly string[] | undefined;
        if (memberRoles) {
          roles.push({ className, member, decorator: 'Roles', roles: memberRoles });
        }
      }
    }
    this.backOffice = backOffice;
    this.roles = roles;
  }
}
