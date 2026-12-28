import { Fqn, Injectable } from '@leyyo/core';
import { buildSchema, graphql } from 'graphql';
import { FQN } from '../leyyo/namespace.ts';

/** The bike catalog for partners, answered through a GraphQL schema with graphql-js. */
@Fqn(FQN)
@Injectable()
export class CatalogService {
  private readonly _schema = buildSchema('type Query { models: [String!]! }');

  /** The bike models, through the schema. */
  async models(): Promise<string> {
    const result = await graphql({
      schema: this._schema,
      source: '{ models }',
      rootValue: { models: ['Velo City', 'Velo Trail'] },
    });
    return JSON.stringify(result.data);
  }
}
