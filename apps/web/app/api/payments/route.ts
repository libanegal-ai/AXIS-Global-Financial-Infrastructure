import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

async function sessionToken() {
  return (await cookies()).get('axis_session')?.value;
}
function apiUrl() {
  const base = process.env.AXIS_API_URL;
  return base ? new URL('/api/v1/payments', base) : null;
}
export async function GET() {
  const token = await sessionToken();
  const url = apiUrl();
  if (!token) return NextResponse.json({ message: 'Authentication required' }, { status: 401 });
  if (!url) return NextResponse.json({ message: 'API is not configured' }, { status: 503 });
  try {
    const upstream = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
    const data = await upstream.json();
    return NextResponse.json(data, { status: upstream.status });
  } catch {
    return NextResponse.json({ message: 'Payment service is unavailable' }, { status: 503 });
  }
}
export async function POST(request: Request) {
  const origin = request.headers.get('origin');
  const host = request.headers.get('host');
  try {
    if (!origin || !host || new URL(origin).host.toLowerCase() !== host.toLowerCase()) {
      return NextResponse.json({ message: 'Cross-origin request rejected' }, { status: 403 });
    }
  } catch {
    return NextResponse.json({ message: 'Cross-origin request rejected' }, { status: 403 });
  }
  const token = await sessionToken();
  const url = apiUrl();
  if (!token) return NextResponse.json({ message: 'Authentication required' }, { status: 401 });
  if (!url) return NextResponse.json({ message: 'API is not configured' }, { status: 503 });
  const idempotencyKey = request.headers.get('idempotency-key');
  if (!idempotencyKey || idempotencyKey.length < 8 || idempotencyKey.length > 128) {
    return NextResponse.json({ message: 'A valid Idempotency-Key is required' }, { status: 400 });
  }
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ message: 'Invalid request body' }, { status: 400 }); }
  try {
    const upstream = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'Idempotency-Key': idempotencyKey },
      body: JSON.stringify(body), cache: 'no-store',
    });
    const data = await upstream.json();
    return NextResponse.json(data, { status: upstream.status });
  } catch {
    return NextResponse.json({ message: 'Payment service is unavailable' }, { status: 503 });
  }
}