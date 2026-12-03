import { pipeline, registry } from '@leyyo/core';
import { Authenticate } from '@leyyo/security';
import { JwtSecurityProvider } from '@leyyo/security-jwt';

// Every route asks for a token of the shop; its key is `SECURITY_JWT_SECRET` of the environment.
JwtSecurityProvider.create()
  .jwt({ issuers: ['https://id.velo.example'], audiences: ['velo-shop'] })
  .attach();
pipeline.use(registry.get(Authenticate));
