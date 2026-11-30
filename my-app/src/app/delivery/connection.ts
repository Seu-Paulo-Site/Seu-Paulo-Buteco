import 'server-only';

export function getDeliveryConnection() {
  const url = process.env.DELIVERY_SUPABASE_URL?.trim();
  const key = process.env.DELIVERY_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!url || !key || !/^sb_publishable_[\w-]+$/.test(key)) return null;

  try {
    const origin = new URL(url);
    const local = origin.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(origin.hostname);
    return origin.protocol === 'https:' || local ? { url: origin.origin, key } : null;
  } catch {
    return null;
  }
}
