import { Fqn, Injectable } from '@leyyo/core';
import { instanceToPlain, plainToInstance } from 'class-transformer';
import { FQN } from '../leyyo/namespace.ts';

/** A rider as the profile area keeps it. */
class Rider {
  name = '';
  rides = 0;
}

/** Rider profiles, mapped to and from plain objects with class-transformer. */
@Fqn(FQN)
@Injectable()
export class ProfilesService {
  /** The profile of `name`, mapped in and out again. */
  show(name: string): string {
    const rider = plainToInstance(Rider, { name, rides: 12 });
    return JSON.stringify(instanceToPlain(rider));
  }
}
