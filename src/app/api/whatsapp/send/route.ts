import { NextRequest, NextResponse } from 'next/server';

// Minimal WhatsApp Cloud API sender
// Requires env vars:
// - WHATSAPP_ACCESS_TOKEN
// - WHATSAPP_PHONE_NUMBER_ID
// Optional:
// - WHATSAPP_API_VERSION (default v20.0)

export async function POST(req: NextRequest) {
  try {
    const { to, text, leadId, leadName } = await req.json();
    if (!to || !text) {
      return NextResponse.json({ error: 'Missing to or text' }, { status: 400 });
    }

    const token = process.env.WHATSAPP_ACCESS_TOKEN;
    const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
    const apiVersion = process.env.WHATSAPP_API_VERSION || 'v20.0';
    if (!token || !phoneNumberId) {
      return NextResponse.json({ error: 'Server not configured: missing WHATSAPP_ACCESS_TOKEN/WHATSAPP_PHONE_NUMBER_ID' }, { status: 500 });
    }

    const url = `https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`;
    const payload = {
      messaging_product: 'whatsapp',
      to: String(to).replace(/\D/g, ''),
      type: 'text',
      text: { body: String(text) },
    } as const;

    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const data = await res.json();
    if (!res.ok) {
      return NextResponse.json({ error: 'WhatsApp API error', details: data }, { status: res.status });
    }

    // Optionally, persist outbound message metadata here (left for later secure storage work)
    // We avoid Firestore writes on the server until credentials are migrated securely.

    return NextResponse.json({ ok: true, response: data, leadId, leadName });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'Unknown error' }, { status: 500 });
  }
}
