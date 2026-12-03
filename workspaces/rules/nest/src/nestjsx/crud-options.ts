import type { Type } from '@nestjs/common';
import { PartialType } from '@nestjs/mapped-types';
import type { CrudOptions } from '@nestjsx/crud';

/** The options every entity of the shop gives `@Crud`: its five routes, a text id, its DTOs. */
export const crudOf = (dto: Type<object>, create: Type<object>): CrudOptions => ({
  model: { type: dto },
  dto: { create, update: PartialType(create) },
  serialize: { get: dto, create: dto, update: dto },
  params: { id: { field: 'id', type: 'string', primary: true } },
  routes: {
    only: ['getManyBase', 'getOneBase', 'createOneBase', 'updateOneBase', 'deleteOneBase'],
  },
  validation: { whitelist: true, transform: true },
});
