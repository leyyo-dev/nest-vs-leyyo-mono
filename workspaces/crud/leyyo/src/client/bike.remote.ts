import { config, Fqn } from '@leyyo/core';
import { Remote } from '@leyyo/http';
import { BikeApi } from '#bike-api';
import { FQN } from '../shop/namespace.ts';
import { BikeRemoteConfig } from './bike-remote.config.ts';

/** Calls `BikeApi` of the bike service. */
@Remote({ baseUrl: () => config.get(BikeRemoteConfig).baseUrl, timeoutMs: 5000 })
@Fqn(FQN)
export class BikeRemote extends BikeApi {}
