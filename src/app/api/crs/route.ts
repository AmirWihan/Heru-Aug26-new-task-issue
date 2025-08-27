import { NextRequest, NextResponse } from 'next/server';
import { calculateCrsScore } from '@/ai/flows/crs-calculator';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const result = await calculateCrsScore(body as any);
    return NextResponse.json(result);
  } catch (e: any) {
    console.error('CRS API error', e);
    return NextResponse.json({ error: 'Failed to calculate CRS' }, { status: 500 });
  }
}
