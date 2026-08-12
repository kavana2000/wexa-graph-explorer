import { NextResponse } from 'next/server';
import { getPackageInfo, getDependencyTree } from '@/lib/queries';

export async function GET(request, { params }) {
  const { name } = await params;
  const depthParam = request.nextUrl.searchParams.get('depth');

  try {
    const info = await getPackageInfo(name);
    if (!info) {
      return NextResponse.json({ error: 'Package not found' }, { status: 404 });
    }
    const dependencies = await getDependencyTree(name, depthParam || 3);
    return NextResponse.json({ package: info, dependencies });
  } catch (err) {
    console.error('DB error in /api/package/[name]:', err);
    return NextResponse.json(
      { error: 'Could not reach the database. Please try again shortly.' },
      { status: 503 }
    );
  }
}