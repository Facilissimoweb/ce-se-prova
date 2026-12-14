/**
 * ENN-252 — the demo token must never unlock paid content on a deployment.
 *
 * Regression guard for the ALLOW_DIRECT_UNLOCK bypass: the demo bearer token
 * ships in the client bundle, so it must work only outside production — even
 * when ALLOW_DIRECT_UNLOCK=true. Covers Nina Studio (chat) and the shared guard
 * used by the Area Riservata PDF.
 *
 * Run: npx tsx scripts/assert-demo-token-prod-closed.ts
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  isLocalDemoAllowed,
  isLocalDemoToken,
} from '../src/lib/localDemoAuth.ts';
import { postChatMessage } from '../src/server/routes/chat.ts';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const DEMO_BEARER = 'Bearer demo-reserved-token';
/** Unique limiter key per run so repeated runs never trip the chat budget. */
const TEST_IP = `assert-demo-${process.pid}`;

let failed = 0;
function assert(cond: boolean, label: string) {
  if (!cond) {
    console.error('FAIL:', label);
    failed += 1;
  } else {
    console.log('PASS:', label);
  }
}

/** Set the environment the route reads, and keep chat offline (no Groq). */
function setEnv(nodeEnv: string, allowDirectUnlock?: string): void {
  process.env.NODE_ENV = nodeEnv;
  if (allowDirectUnlock === undefined) {
    delete process.env.ALLOW_DIRECT_UNLOCK;
  } else {
    process.env.ALLOW_DIRECT_UNLOCK = allowDirectUnlock;
  }
  delete process.env.TAROTITALIACHATGENERICAGROQ_API_KEY;
}

async function studioWithDemoToken(): Promise<{
  status: number;
  body: Record<string, unknown>;
}> {
  const result = await postChatMessage({
    body: { message: 'dimmi degli arcani maggiori', mode: 'studio' },
    authorization: DEMO_BEARER,
    ip: TEST_IP,
  });
  return { status: result.status, body: result.body as Record<string, unknown> };
}

async function main() {
  // --- Production: bypass closed, even with ALLOW_DIRECT_UNLOCK=true ---------
  setEnv('production', 'true');
  assert(!isLocalDemoAllowed(), 'production: local demo not allowed');
  assert(
    !isLocalDemoToken(DEMO_BEARER),
    'production: demo bearer token rejected (ALLOW_DIRECT_UNLOCK=true)'
  );

  const prod = await studioWithDemoToken();
  // Denied by auth. A bypass would return code "missing_key" (Groq unreachable
  // after the guard let the request through), so the code is the real signal.
  assert(prod.status === 401 || prod.status === 503, 'production: studio denied (401/503)');
  assert(
    prod.body.code === 'studio_auth',
    'production: studio denial is studio_auth (no demo bypass)'
  );
  assert(
    prod.body.code !== 'missing_key',
    'production: demo token did not reach the Groq step'
  );

  // --- Development: bypass open, so local preview keeps working -------------
  setEnv('development');
  assert(isLocalDemoAllowed(), 'development: local demo allowed');
  assert(isLocalDemoToken(DEMO_BEARER), 'development: demo bearer token accepted');
  assert(
    !isLocalDemoToken('Bearer altro-token'),
    'development: invented token rejected'
  );
  assert(!isLocalDemoToken(undefined), 'development: missing header rejected');
  assert(
    !isLocalDemoToken('demo-reserved-token'),
    'development: token without Bearer prefix rejected'
  );

  const dev = await studioWithDemoToken();
  assert(dev.status !== 401, 'development: demo token is not denied by auth');
  assert(
    dev.body.code !== 'studio_auth',
    'development: demo token passes the Studio gate'
  );
  assert(
    dev.body.code === 'missing_key',
    'development: request proceeds to the Groq step (key unset)'
  );

  // --- Source: one guard, no ALLOW_DIRECT_UNLOCK shortcut -------------------
  // Code only: the file may mention ALLOW_DIRECT_UNLOCK in a comment.
  const guardCode = readFileSync(
    path.join(root, 'src/lib/localDemoAuth.ts'),
    'utf8'
  )
    .split('\n')
    .filter((line) => !/^\s*(\*|\/\/|\/\*)/.test(line))
    .join('\n');
  assert(
    !guardCode.includes('ALLOW_DIRECT_UNLOCK'),
    'src/lib/localDemoAuth.ts: no ALLOW_DIRECT_UNLOCK shortcut'
  );

  const serverFiles = [
    'src/server/routes/chat.ts',
    'src/server/routes/reserved.ts',
    'src/server/apiEntries/chat.ts',
    'src/server/apiEntries/reserved.ts',
    'server.ts',
  ];
  for (const file of serverFiles) {
    const source = readFileSync(path.join(root, file), 'utf8');
    assert(
      !source.includes('demo-reserved-token'),
      `${file}: demo token constant lives only in src/lib/localDemoAuth.ts`
    );
  }

  const chatRoute = readFileSync(
    path.join(root, 'src/server/routes/chat.ts'),
    'utf8'
  );
  assert(
    chatRoute.includes('isLocalDemoToken'),
    'chat route uses the shared demo guard'
  );

  const reservedPdf = readFileSync(
    path.join(root, 'src/server/apiEntries/reserved.ts'),
    'utf8'
  );
  assert(
    reservedPdf.includes('isLocalDemoToken'),
    'reserved PDF entry uses the shared demo guard'
  );

  const devServer = readFileSync(path.join(root, 'server.ts'), 'utf8');
  assert(
    devServer.includes('isLocalDemoToken'),
    'server.ts PDF demo bypass uses the shared demo guard'
  );

  if (failed > 0) {
    console.error(`\n${failed} assertion(s) failed`);
    process.exit(1);
  }
  console.log('\nAll ENN-252 demo token prod-closed asserts passed.');
}

void main();
