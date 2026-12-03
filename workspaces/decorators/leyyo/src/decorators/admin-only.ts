import { FQN } from '../shop/namespace.ts';
import { rolesDef } from './roles.ts';

const adminOnlyDef = rolesDef.alias({ fqn: FQN.of('AdminOnly'), targets: ['method'] });

/** `@Roles('admin')` under its own name, for methods only. */
export const AdminOnly = adminOnlyDef.factory(() => adminOnlyDef.decorate(['admin']));
