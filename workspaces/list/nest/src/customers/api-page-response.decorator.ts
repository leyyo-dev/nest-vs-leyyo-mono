import { applyDecorators, type Type } from '@nestjs/common';
import { ApiExtraModels, ApiOkResponse, getSchemaPath } from '@nestjs/swagger';
import { PageDto } from './page.dto.ts';

/**
 * Documents a page of `model`, as the OpenAPI chapter writes a generic answer ("Advanced: Generic
 * ApiResponse"): the envelope by `$ref`, its `items` by `allOf`.
 */
export const ApiPageResponse = (model: Type): MethodDecorator =>
  applyDecorators(
    ApiExtraModels(PageDto, model),
    ApiOkResponse({
      schema: {
        allOf: [
          { $ref: getSchemaPath(PageDto) },
          {
            properties: { items: { type: 'array', items: { $ref: getSchemaPath(model) } } },
            required: ['items'],
          },
        ],
      },
    }),
  );
