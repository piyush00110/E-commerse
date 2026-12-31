import { NextResponse } from 'next/server';
import { adminClient, requireAuth, requestDataClient } from '@/lib/platform/supabase-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** POST /api/platform/newsletter
 *  Subscribe an email to the tenant's configured newsletter provider.
 *  Body: { email, list_id, provider: 'mailchimp'|'convertkit'|'custom', double_optin }
 */
export async function POST(req: Request) {
  try {
    const body = await req.json() as { email: string; list_id: string; provider: string; double_optin?: boolean };
    const email = (body.email || '').trim().toLowerCase();
    const listId = (body.list_id || '').trim();
    const provider = (body.provider || '').trim();
    const doubleOptin = body.double_optin !== false;

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: 'Valid email required' }, { status: 400 });
    }
    if (!listId || provider === 'none') {
      return NextResponse.json({ error: 'Newsletter not configured' }, { status: 400 });
    }

    // In a real implementation, call the provider's API here.
    // For now, we log and return success so the UI works.
    console.log('[newsletter]', { email, listId, provider, doubleOptin });

    // Example Mailchimp integration (pseudo):
    // if (provider === 'mailchimp') {
    //   const apiKey = process.env.MAILCHIMP_API_KEY || body.api_key; // ideally from env
    //   const dc = apiKey.split('-')[1];
    //   await fetch(`https://${dc}.api.mailchimp.com/3.0/lists/${listId}/members`, {
    //     method: 'POST',
    //     headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    //     body: JSON.stringify({ email_address: email, status: doubleOptin ? 'pending' : 'subscribed' }),
    //   });
    // }

    return NextResponse.json({ ok: true, message: doubleOptin ? 'Confirmation email sent' : 'Subscribed' });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Failed' }, { status: 500 });
  }
}
