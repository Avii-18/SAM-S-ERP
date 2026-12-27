import { ENV } from './config/env.ts';
import { createBackendApp } from './app.ts';

const app = createBackendApp();

app.listen(ENV.PORT, '0.0.0.0', () => {
  console.log(`SAM'S Construction ERP backend listening on port ${ENV.PORT}`);
});
