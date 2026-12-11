import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { mkdirSync, existsSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { randomBytes } from 'node:crypto';
const path = resolve('.local/mongodb');
mkdirSync(path, { recursive: true });
const replica = await MongoMemoryReplSet.create({
  binary: { version: '8.0.17' },
  instanceOpts: [{ port: 27017, dbPath: path }],
  replSet: { count: 1, name: 'rs0', storageEngine: 'wiredTiger' },
});
const uri = replica.getUri('eventora_demo');
if (!existsSync('apps/api/.env')) {
  writeFileSync(
    'apps/api/.env',
    `NODE_ENV=development\nPORT=4100\nWEB_URL=http://127.0.0.1:5173\nMONGODB_URI=${uri}\nJWT_SECRET=${randomBytes(48).toString('hex')}\nCOOKIE_SECURE=false\nSEED_DEMO=true\nDEMO_PASSWORD=${randomBytes(15).toString('base64url')}\n`,
  );
  console.info(
    'Created ignored apps/api/.env for this local demo. No external services configured.',
  );
}
console.info(
  `Local persistent MongoDB replica set ready on port ${new URL(uri).port}. Database: eventora_demo. Keep this command running.`,
);
const stop = async () => {
  await replica.stop({ doCleanup: false });
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
await new Promise(() => {});
