import { NextRequest, NextResponse } from 'next/server';

// WhatsApp Cloud API Webhook
// Set env WHATSAPP_VERIFY_TOKEN to the same value you configure in Meta App dashboard.

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const mode = searchParams.get('hub.mode');
  const token = searchParams.get('hub.verify_token');
  const challenge = searchParams.get('hub.challenge');

  const verifyToken = process.env.WHATSAPP_VERIFY_TOKEN;
  if (mode === 'subscribe' && token && verifyToken && token === verifyToken) {
    return new NextResponse(challenge ?? '', { status: 200 });
  }
  return new NextResponse('Forbidden', { status: 403 });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    // For now, just acknowledge. In the next step we can:
    // - Parse messages
    // - Upsert into Firestore under leads/{leadId}/messages (requires secure mapping)
    // - Optionally emit server-sent events or revalidate paths
    // Meta requires a 200 within 10s
    return NextResponse.json({ received: true });
  } catch (e) {
    return NextResponse.json({ received: false }, { status: 200 });
  }
}
