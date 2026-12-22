import { resolve } from 'node:path';
import { startApp } from './app.ts';

const app = await startApp({ port: Number(process.env.PORT ?? 4321), dist: resolve(process.env.DIST ?? 'dist') });
console.log(`Sky Climb is listening on port ${app.port}`);

let closing = false;
for (const signal of ['SIGTERM', 'SIGINT'] as const) process.on(signal, () => {
  if (closing) return;
  closing = true;
  void app.close().then(() => process.exit(0));
});
