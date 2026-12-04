// The shop both entry points serve: the bikes and the probe on the `node:http` server.
import './shop/guard.ts';
import './shop/app-setup.service.ts';
import './bikes/bikes.controller.ts';
import './probe/probe.controller.ts';
