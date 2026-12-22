import { pushConfig } from '../_lib/config.js';

// Tells the app whether reminders are configured, so Ajustes only shows them when they work.
export function GET() {
  const config = pushConfig();
  return Response.json(config ? { ready: true, publicKey: config.publicKey } : { ready: false }, {
    headers: { 'Cache-Control': 'public, max-age=0, s-maxage=300' },
  });
}
