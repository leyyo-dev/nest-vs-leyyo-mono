import { Field, Fqn } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

/** `POST /logins`. */
@Fqn(FQN.of('Login'))
export class LoginDto {
  @Field('leyyo.core.PlainText')
  user!: string;
  @Field('leyyo.core.PlainText')
  password!: string;
}

/** The answer of a login. */
@Fqn(FQN.of('LoginResult'))
export class LoginResultDto {
  @Field('leyyo.core.PlainText')
  user!: string;
}

/** What the handlers of a login return. */
export interface LoginResult {
  readonly user: string;
}
