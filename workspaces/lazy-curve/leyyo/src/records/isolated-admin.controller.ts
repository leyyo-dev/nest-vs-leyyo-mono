import { Fqn, isolated, Lazy, NoInput, Output } from '@leyyo/core';
import { Get } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import type { AdminTask } from '../isolated/admin.task.ts';
import { FQN } from '../leyyo/namespace.ts';

/** The admin task, run in a worker of its own on every call; the main thread never imports it. */
const adminTask = isolated.entry<AdminTask>(
  'velo.shop.AdminTask',
  new URL('../isolated/admin.task.ts', import.meta.url),
);

/** `GET /isolated/admin`: the bikes as an xlsx file, made in an isolated worker. */
@Controller({ path: '/isolated/admin' })
@Fqn(FQN)
@Lazy()
@Public()
export class IsolatedAdminController {
  /** Runs the task in a worker; the worker and what it imported are gone after the call. */
  @Get()
  @NoInput()
  @Output('string')
  bikes(): Promise<string> {
    return adminTask.run('bikes', []);
  }
}
