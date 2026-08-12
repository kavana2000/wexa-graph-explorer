import { NextResponse } from 'next/server';
import { getTopRiskyMaintainers } from '@/lib/queries';

export async function GET(request) {
  const limitParam = request.nextUrl.searchParams.get('limit');

  try {
    const maintainers = await getTopRiskyMaintainers(limitParam || 15);
    return NextResponse.json({ maintainers });
  } catch (err) {
    console.error('DB error in /api/dashboard:', err);
    return NextResponse.json(
      { error: 'Could not reach the database. Please try again shortly.' },
      { status: 503 }
    );
  }
}