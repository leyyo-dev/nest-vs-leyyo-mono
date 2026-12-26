import type { ShopApp, ShopReply } from '@leyyo/nest-vs-leyyo-shared/testing';
import { apps } from './apps.ts';
import type { HookServer } from './hook-server.ts';
import type { TextServer } from './text-server.ts';

/** The names of the two processes of a service, the "pods" of a test. */
export const PODS = ['pod-a', 'pod-b'] as const;

/** A pod's name. */
export type Pod = (typeof PODS)[number];

/** The two running processes of one application. */
export class PodPair {
  constructor(private readonly _pods: Readonly<Record<Pod, ShopApp>>) {}

  /** One process. */
  of(pod: Pod): ShopApp {
    return this._pods[pod];
  }

  /** Sends the same `GET` to both processes. */
  async get(
    path: string,
    headers: Readonly<Record<string, string>> = {},
  ): Promise<Record<Pod, ShopReply>> {
    const send = (pod: Pod): Promise<ShopReply> =>
      this._pods[pod].send({ method: 'GET', path, headers });
    const [a, b] = await Promise.all([send('pod-a'), send('pod-b')]);
    return { 'pod-a': a, 'pod-b': b };
  }

  /** Stops both processes. */
  async stop(): Promise<void> {
    await Promise.all(PODS.map((p) => this._pods[p].stop()));
  }
}

/** How often the Leyyo processes poll the hub in the tests; 5 s by default in Leyyo. */
const POLL_MS = '150';

/** Starts one more process of the Leyyo application, as a pod that joins later. */
export const startLeyyoPod = (
  hook: HookServer,
  text: TextServer,
  pod: string,
  env: Readonly<Record<string, string>> = {},
  entry = 'main',
): Promise<ShopApp> =>
  apps.start('leyyo', entry, {
    DEPLOY_ENV: 'staging',
    SERVER_SHOULD_CLOSE_UNSECURED_ROUTES: 'false',
    LOG_LEVEL: 'debug',
    PRJ_POD: pod,
    PRJ_HOOK_SERVER_URL: hook.urlOf(pod),
    PRJ_HOOK_POLL_MS: POLL_MS,
    HUB_VERIFY_KEY: hook.verifyKey,
    HUB_LOGGER_CAN_SET_LEVELS: 'true',
    HUB_CONFIG_CAN_CHANGE: 'true',
    TEXTS_SERVER_URL: text.url,
    TEXTS_WEBHOOK_SECRET: text.secret,
    ...env,
  });

/** Starts the Leyyo application twice, each process with its own name at the hook server. */
export const startLeyyoPods = async (
  hook: HookServer,
  text: TextServer,
  env: Readonly<Record<string, string>> = {},
): Promise<PodPair> => {
  const [a, b] = await Promise.all([
    startLeyyoPod(hook, text, 'pod-a', env),
    startLeyyoPod(hook, text, 'pod-b', env),
  ]);
  return new PodPair({ 'pod-a': a, 'pod-b': b });
};

/** Starts an entry point of the NestJS application twice; `envOf` gives each process its own. */
export const startNestPods = async (
  entry: string,
  envOf: (pod: Pod) => Readonly<Record<string, string>> = () => ({}),
): Promise<PodPair> => {
  const [a, b] = await Promise.all([
    apps.start('nest', entry, envOf('pod-a')),
    apps.start('nest', entry, envOf('pod-b')),
  ]);
  return new PodPair({ 'pod-a': a, 'pod-b': b });
};

/** The time one scenario may take: it starts processes and waits for polls. */
export const TEST_TIMEOUT_MS = 60_000;
