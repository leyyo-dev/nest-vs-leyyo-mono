import { InjectLogger, Input, Output, type Logger } from '@leyyo/core';
import { Post } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { LoginDto, LoginResultDto, type LoginResult } from './login.dto.ts';

/** The logins of the web shop; the mistake: a debugging line that logs what came in was left in. */
@Controller({ path: '/logins' })
@Public()
export class LoginsController {
  @InjectLogger()
  private accessor _log!: Logger;

  /** Logs a customer in; the input goes to the log as an object. */
  @Post()
  @Input(LoginDto)
  @Output(LoginResultDto)
  login(input: LoginDto): LoginResult {
    this._log.info('login', { user: input.user, password: input.password });
    return { user: input.user };
  }

  /** The same with the secret written into the text of the line. */
  @Post('/text')
  @Input(LoginDto)
  @Output(LoginResultDto)
  loginText(input: LoginDto): LoginResult {
    this._log.info(`login of ${input.user} with ${input.password}`);
    return { user: input.user };
  }
}
