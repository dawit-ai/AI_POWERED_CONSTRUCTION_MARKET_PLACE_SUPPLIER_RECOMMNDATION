import { config as loadDotenv } from 'dotenv';
import { existsSync } from 'node:fs';
import { basename, resolve } from 'node:path';

export function loadEnvironmentFiles(cwd: string = process.cwd()): void {
  const directories = basename(cwd) === 'server' ? [resolve(cwd, '..'), cwd] : [cwd];

  for (const directory of directories) {
    // .env.local takes precedence over .env; real process environment wins over both.
    for (const fileName of ['.env.local', '.env']) {
      const candidate = resolve(directory, fileName);
      if (existsSync(candidate)) {
        loadDotenv({ path: candidate, override: false });
      }
    }
  }
}
