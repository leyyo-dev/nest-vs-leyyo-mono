import { registry } from '@leyyo/core';
import { FQN } from '../shop/namespace.ts';

const auditedDef = registry.define({ fqn: FQN.of('Audited'), targets: ['class'] });

/** Marks a class whose calls the shop audits. */
export const Audited = auditedDef.factory(() => auditedDef.decorate());
