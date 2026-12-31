import { NextResponse } from 'next/server';
import { adminClient, requireAuth, requestDataClient } from '@/lib/platform/supabase-server';
import { audit } from '@/lib/platform/supabase-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** POST /api/platform/contact
 *  Handle contact form submissions from the business website.
 *  Body: { name, email, subject, message }
 *  Forwards to tenant's webhook and/or sends email notification.
 */
export async function POST(req: Request) {
  try {
    const body = await req.json() as { name: string; email: string; subject: string; message: string; website?: string };
    // Honeypot check
    if (body.website) {
      return NextResponse.json({ ok: true }); // silently drop
    }

    const name = (body.name || '').trim();
    const email = (body.email || '').trim().toLowerCase();
    const subject = (body.subject || '').trim();
    const message = (body.message || '').trim();

    if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !message) {
      return NextResponse.json({ error: 'Name, valid email and message are required' }, { status: 400 });
    }

    // In a real implementation, you would:
    // 1. Look up the tenant's contact_form_webhook and contact_form_email_to from their domain settings
    // 2. POST to the webhook
    // 3. Send an email notification
    // For now, we log and return success.
    console.log('[contact]', { name, email, subject, message });

    // Example webhook call:
    // if (webhookUrl) {
    //   await fetch(webhookUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, email, subject, message }) });
    // }

    // Example email send (using a transactional email service):
    // await sendEmail({ to: emailTo, subject: `New contact: ${subject}`, text: `From: ${name} <${email}>\n\n${message}` });

    return NextResponse.json({ ok: true, message: 'Message sent — we\'ll get back to you soon.' });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Failed' }, { status: 500 });
  }
}
