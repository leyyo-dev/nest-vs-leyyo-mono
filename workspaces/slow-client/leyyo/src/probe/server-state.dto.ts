import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** What the `node:http` server of the process is set to, and what it holds now. */
export interface ServerState {
  headersTimeout: number;
  requestTimeout: number;
  keepAliveTimeout: number;
  /** The socket timeout of the server, `0` when it has none. */
  timeout: number;
  /** The interval at which Node.js looks for requests past their time limits. */
  connectionsCheckingInterval: number;
  /** The most connections the server takes, `0` when it has no limit. */
  maxConnections: number;
  /** The connections open now. */
  connections: number;
  rssBytes: number;
  heapUsedBytes: number;
  arrayBuffersBytes: number;
}

/** The state of the server. */
@Fqn(FQN.of('ServerState'))
export class ServerStateDto implements ServerState {
  @Field('leyyo.core.Integer')
  headersTimeout!: number;
  @Field('leyyo.core.Integer')
  requestTimeout!: number;
  @Field('leyyo.core.Integer')
  keepAliveTimeout!: number;
  @Field('leyyo.core.Integer')
  timeout!: number;
  @Field('leyyo.core.Integer')
  connectionsCheckingInterval!: number;
  @Field('leyyo.core.Integer')
  maxConnections!: number;
  @Field('leyyo.core.Integer')
  connections!: number;
  @Field('leyyo.core.Integer')
  rssBytes!: number;
  @Field('leyyo.core.Integer')
  heapUsedBytes!: number;
  @Field('leyyo.core.Integer')
  arrayBuffersBytes!: number;
}
