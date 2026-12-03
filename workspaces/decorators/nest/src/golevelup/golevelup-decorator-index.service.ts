import { DiscoveryService } from '@golevelup/nestjs-discovery';
import { Injectable, type OnModuleInit } from '@nestjs/common';
import { Audited } from '../decorators/audited.decorator.ts';
import { BACK_OFFICE } from '../decorators/back-office.ts';
import { Roles } from '../decorators/roles.decorator.ts';
import type { DecoratorUse } from '../lookup/decorator-use.ts';

/** The lookups of `DecoratorIndex`, on the discovery service of `@golevelup/nestjs-discovery`. */
@Injectable()
export class GolevelupDecoratorIndex implements OnModuleInit {
  /** The names of the classes that carry `@Audited`. */
  audited: readonly string[] = [];
  /** The methods that carry a decorator of the back office, with its options. */
  backOffice: readonly DecoratorUse[] = [];
  /** The uses of `@Roles` and of the decorators made from it. */
  roles: readonly DecoratorUse[] = [];

  constructor(private readonly discovery: DiscoveryService) {}

  /** Reads the modules once, when they are initialized. */
  async onModuleInit(): Promise<void> {
    const audited = [
      ...(await this.discovery.providersWithMetaAtKey(Audited.KEY)),
      ...(await this.discovery.controllersWithMetaAtKey(Audited.KEY)),
    ];
    this.audited = audited.map((found) => found.discoveredClass.name);

    const backOffice: DecoratorUse[] = [];
    for (const [decorator, definition] of Object.entries(BACK_OFFICE)) {
      const methods = [
        ...(await this.discovery.providerMethodsWithMetaAtKey<object>(definition.KEY)),
        ...(await this.discovery.controllerMethodsWithMetaAtKey<object>(definition.KEY)),
      ];
      for (const { meta, discoveredMethod } of methods) {
        backOffice.push({
          className: discoveredMethod.parentClass.name,
          member: discoveredMethod.methodName,
          decorator,
          ...meta,
        });
      }
    }
    this.backOffice = backOffice;

    type RoleList = readonly string[];
    const classes = [
      ...(await this.discovery.providersWithMetaAtKey<RoleList>(Roles.KEY)),
      ...(await this.discovery.controllersWithMetaAtKey<RoleList>(Roles.KEY)),
    ];
    const methods = [
      ...(await this.discovery.providerMethodsWithMetaAtKey<RoleList>(Roles.KEY)),
      ...(await this.discovery.controllerMethodsWithMetaAtKey<RoleList>(Roles.KEY)),
    ];
    this.roles = [
      ...classes.map((found) => ({
        className: found.discoveredClass.name,
        decorator: 'Roles',
        roles: found.meta,
      })),
      ...methods.map((found) => ({
        className: found.discoveredMethod.parentClass.name,
        member: found.discoveredMethod.methodName,
        decorator: 'Roles',
        roles: found.meta,
      })),
    ];
  }
}
