// Server settings of the reminders. Everything secret comes from environment variables; until all of them
// exist the feature stays off and the app does not show it.

export interface PushConfig {
  publicKey: string;
  privateKey: string;
  serviceAccount: { projectId: string; clientEmail: string; privateKey: string };
}

export function pushConfig(env: Record<string, string | undefined> = process.env): PushConfig | undefined {
  const publicKey = env.VAPID_PUBLIC_KEY?.trim();
  const privateKey = env.VAPID_PRIVATE_KEY?.trim();
  if (!publicKey || !privateKey || !env.FIREBASE_SERVICE_ACCOUNT) return undefined;
  try {
    const json = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT) as { project_id?: string; client_email?: string; private_key?: string };
    if (!json.project_id || !json.client_email || !json.private_key) throw new Error('missing field');
    return { publicKey, privateKey, serviceAccount: { projectId: json.project_id, clientEmail: json.client_email, privateKey: json.private_key } };
  } catch {
    // Never log the value itself.
    console.error('[push] FIREBASE_SERVICE_ACCOUNT is not a valid service account JSON');
    return undefined;
  }
}
