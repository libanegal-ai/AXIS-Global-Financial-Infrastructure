import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

type RouteContext = { params: Promise<{ segments: string[] }> };

async function proxy(request: NextRequest, context: RouteContext) {
  const token = (await cookies()).get('axis_session')?.value;
  if (!token) return NextResponse.json({ message: 'Authentication required' }, { status: 401 });
  const apiBase = process.env.AXIS_API_URL;
  if (!apiBase) return NextResponse.json({ message: 'AXIS API is not configured' }, { status: 503 });
  const { segments } = await context.params;
  if (!Array.isArray(segments) || segments.length === 0 || segments.some((part) => part === '.' || part === '..')) {
    return NextResponse.json({ message: 'Invalid route' }, { status: 400 });
  }
  const path = '/api/v1/near-intents/agent/owner/' + segments.map(encodeURIComponent).join('/');
  const target = new URL(path, apiBase);
  target.search = request.nextUrl.search;
  const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
  const idempotencyKey = request.headers.get('idempotency-key');
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;
  let body: string | undefined;
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    headers['Content-Type'] = 'application/json';
    body = await request.text();
  }
  try {
    const upstream = await fetch(target, { method: request.method, headers, body, cache: 'no-store' });
    const responseBody = await upstream.text();
    return new NextResponse(responseBody, {
      status: upstream.status,
      headers: { 'Content-Type': upstream.headers.get('content-type') ?? 'application/json', 'Cache-Control': 'no-store' },
    });
  } catch {
    return NextResponse.json({ message: 'AXIS API is unavailable' }, { status: 503 });
  }
}

export async function GET(request: NextRequest, context: RouteContext) {
  return proxy(request, context);
}
export async function POST(request: NextRequest, context: RouteContext) {
  return proxy(request, context);
}
