import { applyDecorators, type Type } from '@nestjs/common';
import { ApiExtraModels, ApiOkResponse, getSchemaPath } from '@nestjs/swagger';
import { GenericPageDto } from './generic-page.dto.ts';

/**
 * The recipe of the NestJS documentation for a generic answer ("Advanced: Generic ApiResponse"):
 * the generic class and the item class as extra models, and the answer as `allOf` the page with
 * its `items` written by hand.
 */
export const ApiPaginatedResponse = (model: Type): MethodDecorator & ClassDecorator =>
  applyDecorators(
    ApiExtraModels(GenericPageDto, model),
    ApiOkResponse({
      schema: {
        allOf: [
          { $ref: getSchemaPath(GenericPageDto) },
          {
            properties: {
              items: { type: 'array', items: { $ref: getSchemaPath(model) } },
            },
          },
        ],
      },
    }),
  );
