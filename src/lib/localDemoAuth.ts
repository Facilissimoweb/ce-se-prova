/**
 * Local preview identity (Area Riservata demo).
 *
 * The demo token ships in the client bundle, so it is public. It must work only
 * outside production — never because ALLOW_DIRECT_UNLOCK is set on a deployment.
 * One file so the rule cannot drift between the API routes.
 */

export const DEMO_RESERVED_UID = 'demo-reserved-enn103';
const DEMO_RESERVED_TOKEN = 'demo-reserved-token';

/** True only in local development (`npm run dev`). */
export function isLocalDemoAllowed(): boolean {
  return process.env.NODE_ENV !== 'production';
}

/** Bearer demo token — accepted only outside production. */
export function isLocalDemoToken(authorization: string | undefined): boolean {
  if (!isLocalDemoAllowed()) return false;
  if (!authorization || !authorization.startsWith('Bearer ')) return false;
  return authorization.slice('Bearer '.length).trim() === DEMO_RESERVED_TOKEN;
}
