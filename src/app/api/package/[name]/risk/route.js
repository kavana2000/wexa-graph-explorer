import { NextResponse } from 'next/server';
import { getSharedMaintainerRisk } from '@/lib/queries';

export async function GET(request, { params }) {
  const { name } = await params;

  try {
    const risk = await getSharedMaintainerRisk(name);
    return NextResponse.json({ risk });
  } catch (err) {
    console.error('DB error in /api/package/[name]/risk:', err);
    return NextResponse.json(
      { error: 'Could not reach the database. Please try again shortly.' },
      { status: 503 }
    );
  }
}