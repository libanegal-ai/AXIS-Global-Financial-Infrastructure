import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  let body: { email?: string; password?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ message: 'Invalid request body' }, { status: 400 }); }
  if (typeof body.email !== 'string' || typeof body.password !== 'string') {
    return NextResponse.json({ message: 'Email and password are required' }, { status: 400 });
  }
  const apiBase = process.env.AXIS_API_URL ?? process.env.NEXT_PUBLIC_API_URL;
  if (!apiBase) return NextResponse.json({ message: 'Authentication service is not configured' }, { status: 503 });
  try {
    const upstream = await fetch(new URL('/api/v1/auth/login', apiBase), {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: body.email, password: body.password }), cache: 'no-store',
    });
    const data = await upstream.json();
    if (!upstream.ok || typeof data.accessToken !== 'string') {
      return NextResponse.json({ message: upstream.status === 401 ? 'Email or password is incorrect' : 'Sign-in failed' }, { status: upstream.status || 502 });
    }
    const response = NextResponse.json({ user: data.user });
    response.cookies.set('axis_session', data.accessToken, {
      httpOnly: true, secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict', path: '/', maxAge: 15 * 60,
    });
    return response;
  } catch {
    return NextResponse.json({ message: 'Authentication service is unavailable' }, { status: 503 });
  }
}