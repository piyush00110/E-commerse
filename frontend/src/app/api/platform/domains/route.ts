import { NextResponse, type NextRequest } from 'next/server';
import { randomBytes } from 'node:crypto';
import { requireAuth, audit } from '@/lib/platform/supabase-server';
import { customDomainSchema, slugSchema, themeSchema } from '@/lib/platform/schemas';
import { rootHost, slugError } from '@/lib/platform/constants';
import { checkDomainDns } from '@/lib/platform/billing-server';
import { jsonError, needAdmin, parseBody } from '../_lib';

export const runtime = 'nodejs'; export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const gate = await requireAuth(req); if ('error' in gate && gate.error) return gate.error;
  const a = needAdmin(req, gate.caller); if ('error' in a) return a.error;
  const { data } = await a.admin.from('domains').select('*').eq('user_id', gate.caller!.userId).order('created_at');
  return NextResponse.json({ domains: data || [] });
}

/** POST { action:'subdomain', slug } | { action:'custom_domain', custom_domain } | { action:'verify', domain_id } | { action:'theme', settings } */
export async function POST(req: NextRequest) {
  const gate = await requireAuth(req); if ('error' in gate && gate.error) return gate.error;
  const a = needAdmin(req, gate.caller); if ('error' in a) return a.error;
  const admin = a.admin; const uid = gate.caller!.userId;
  const body = await parseBody(req) as Record<string, unknown>;
  // Accept shorthand payloads ({ subdomain_slug } / { custom_domain }) as well as explicit action.
  const action = String(body.action || (body.subdomain_slug ? 'subdomain' : body.custom_domain ? 'custom_domain' : ''));

  if (action === 'subdomain') {
    const parsed = slugSchema.safeParse({ slug: String(body.slug || body.subdomain_slug || '').toLowerCase() });
    if (!parsed.success) return jsonError(parsed.error.issues[0]?.message || 'Invalid slug');
    const slug = parsed.data.slug;
    const err = slugError(slug); if (err) return jsonError(err);
    const { data: taken } = await admin.from('domains').select('id,user_id').eq('subdomain_slug', slug).maybeSingle();
    if (taken && taken.user_id !== uid) return jsonError('Subdomain already taken', 409);
    const { data: mine } = await admin.from('domains').select('*').eq('user_id', uid).is('custom_domain', null).limit(1).maybeSingle();
    let row;
    if (mine) ({ data: row } = await admin.from('domains').update({ subdomain_slug: slug, verification_status: 'verified', ssl_status: 'active', is_primary: true }).eq('id', mine.id).select('*').single());
    else ({ data: row } = await admin.from('domains').insert({ user_id: uid, subdomain_slug: slug, verification_status: 'verified', ssl_status: 'active', is_primary: true }).select('*').single());
    await audit(admin, uid, 'domain.subdomain_set', row?.id, { slug });
    return NextResponse.json({ domain: row });
  }

  if (action === 'custom_domain') {
    const parsed = customDomainSchema.safeParse({ custom_domain: String(body.custom_domain || '').toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '') });
    if (!parsed.success) return jsonError(parsed.error.issues[0]?.message || 'Invalid domain');
    const domain = parsed.data.custom_domain;
    // Eligibility: active subscription whose plan (or custom addons) allows custom domains.
    const { data: sub } = await admin.from('subscriptions').select('*, plan:plans(*)')
      .eq('user_id', uid).eq('status', 'active').order('created_at', { ascending: false }).limit(1).maybeSingle();
    const cfg = (sub?.custom_config_json || {}) as { addons?: Record<string, number> };
    const allowed = !!(sub?.plan?.features_json?.custom_domain) || (cfg.addons?.custom_domain || 0) > 0;
    if (!sub) return jsonError('An active paid plan is required before connecting a custom domain.', 403);
    if (!allowed) return jsonError('Custom domains are not enabled on your current plan. Upgrade or add the custom-domain module.', 403);
    const token = `pf-verify-${randomBytes(12).toString('hex')}`;
    const { data: row, error } = await admin.from('domains').insert({
      user_id: uid, custom_domain: domain, verification_status: 'pending', ssl_status: 'pending',
      verification_token: token, is_primary: false,
    }).select('*').single();
    if (error) return jsonError(error.message.includes('duplicate') ? 'Domain already connected' : error.message, 409);
    await audit(admin, uid, 'domain.custom_requested', row.id, { domain });
    return NextResponse.json({ domain: row, dns_instructions: instructions(domain, token) }, { status: 201 });
  }

  if (action === 'set_primary') {
    const id = String(body.domain_id || body.id || '');
    if (!id) return jsonError('domain_id required');
    const { data: row } = await admin.from('domains').select('*').eq('id', id).eq('user_id', uid).maybeSingle();
    if (!row) return jsonError('Domain not found', 404);
    await admin.from('domains').update({ is_primary: false }).eq('user_id', uid);
    const { data: updated } = await admin.from('domains').update({ is_primary: true }).eq('id', id).select('*').single();
    await audit(admin, uid, 'domain.primary_set', id, { domain: row.custom_domain || row.subdomain_slug });
    return NextResponse.json({ domain: updated });
  }

  if (action === 'verify') {
    const id = String(body.domain_id || '');
    const { data: row } = await admin.from('domains').select('*').eq('id', id).eq('user_id', uid).maybeSingle();
    if (!row?.custom_domain) return jsonError('Custom domain not found', 404);
    const ok = await checkDomainDns(row.custom_domain, row.verification_token);
    await admin.from('domains').update({
      verification_status: ok ? 'verified' : 'failed', ssl_status: ok ? 'active' : 'pending',
    }).eq('id', id);
    await audit(admin, uid, ok ? 'domain.verified' : 'domain.verify_failed', id, { domain: row.custom_domain });
    const { data: updated } = await admin.from('domains').select('*').eq('id', id).single();
    return NextResponse.json({ domain: updated, verified: ok });
  }

  if (action === 'theme' || action === 'update_settings') {
    const parsed = themeSchema.safeParse(body.settings || {});
    if (!parsed.success) {
      const msg = parsed.error.issues.map((i) => `${i.path.join('.') || 'settings'}: ${i.message}`).join('; ');
      return jsonError(msg);
    }
    const { data: row } = await admin.from('domains').select('*').eq('user_id', uid).order('is_primary', { ascending: false }).limit(1).maybeSingle();
    if (!row) return jsonError('Claim a subdomain first, then style your store.', 400);
    const settings = { ...(row.settings_json || {}), ...parsed.data };
    const { data: updated, error: updateError } = await admin.from('domains').update({ settings_json: settings }).eq('id', row.id).select('*').single();
    if (updateError) return jsonError(updateError.message, 500);
    await audit(admin, uid, 'domain.theme_updated', row.id, { store_name: parsed.data.store_name });
    return NextResponse.json({ domain: updated });
  }
  return jsonError('Unknown action');
}

export async function DELETE(req: NextRequest) {
  const gate = await requireAuth(req); if ('error' in gate && gate.error) return gate.error;
  const a = needAdmin(req, gate.caller); if ('error' in a) return a.error;
  const id = req.nextUrl.searchParams.get('id');
  if (!id) return jsonError('id required');
  const { error } = await a.admin.from('domains').delete().eq('id', id).eq('user_id', gate.caller!.userId);
  if (error) return jsonError(error.message);
  await audit(a.admin, gate.caller!.userId, 'domain.deleted', id);
  return NextResponse.json({ ok: true });
}

function instructions(domain: string, token: string) {
  const root = rootHost();
  return {
    cname: { type: 'CNAME', name: domain.split('.')[0] === 'www' ? 'www' : '@', value: `target.${root}` },
    txt: { type: 'TXT', name: `_pf-verify.${domain}`, value: token },
    note: `Add the TXT record to prove ownership, then point the domain to ${root} (CNAME / A 76.76.21.21 on Vercel). Click Verify after DNS propagates (up to 10 min).`,
  };
}
