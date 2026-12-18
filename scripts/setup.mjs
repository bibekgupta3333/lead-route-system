import { randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';
const secret = () => randomBytes(32).toString('hex');
try {
  writeFileSync(
    '.env',
    `POSTGRES_PASSWORD=${secret()}
INTAKE_API_KEY=${secret()}
INTAKE_PORT=3100
SF_INSTANCE_URL=
SF_ACCESS_TOKEN=
`,
    { flag: 'wx', mode: 0o600 },
  );
  console.log('Created private .env for local Compose');
} catch (error) {
  if (error.code !== 'EEXIST') throw error;
  console.log('Existing .env preserved. Check required values in docs/guides/intake.md.');
}
