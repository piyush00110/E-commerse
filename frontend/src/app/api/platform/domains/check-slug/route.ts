import { NextResponse, type NextRequest } from 'next/server';
import { publicServerClient } from '@/lib/platform/supabase-server';
import { slugError } from '@/lib/platform/constants';

export const runtime = 'nodejs'; export const dynamic = 'force-dynamic';

/** GET /api/platform/domains/check-slug?slug=foo — live availability (reserved + DB + reserved_slugs table). */
export async function GET(req: NextRequest) {
  const slug = (req.nextUrl.searchParams.get('slug') || '').toLowerCase().trim();
  const err = slugError(slug);
  if (err) return NextResponse.json({ available: false, error: err });
  const admin = publicServerClient();
  if (!admin) return NextResponse.json({ available: true });
  const [{ data: taken }, { data: reserved }] = await Promise.all([
    admin.from('domains').select('id').eq('subdomain_slug', slug).maybeSingle(),
    admin.from('reserved_slugs').select('slug').eq('slug', slug).maybeSingle(),
  ]);
  if (reserved) return NextResponse.json({ available: false, error: 'Reserved slug' });
  if (taken) return NextResponse.json({ available: false, error: 'Already taken' });
  return NextResponse.json({ available: true });
}
