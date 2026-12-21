'use client';
import React, { useEffect, useState } from 'react';
import { useToast } from '@/context/ToastContext';
import { checkSlug, fetchMe, platformJson, type MePayload } from '@/lib/platform/data';
import { ConfirmModal, Skeletons, StatusBadge } from '@/components/platform/ui';
import { useRootHost } from '@/lib/platform/useRootHost';

export default function DomainsPage() {
  const { showToast } = useToast();
  const [me, setMe] = useState<MePayload | null>(null);
  const [slug, setSlug] = useState(''); const [slugOk, setSlugOk] = useState<boolean | null>(null);
  const [custom, setCustom] = useState(''); const [instructions, setInstructions] = useState<any>(null);
  const [removeId, setRemoveId] = useState<string | null>(null);
  const host = useRootHost();
  const reload = () => fetchMe().then(setMe).catch((e) => showToast(e.message, 'error'));
  useEffect(() => { reload(); }, []); // eslint-disable-line
  if (!me) return <Skeletons rows={2} />;

  const onSlug = async (v: string) => { setSlug(v.toLowerCase()); if (v.length < 3) return setSlugOk(null); const r = await checkSlug(v); setSlugOk(r.available); if (!r.available) showToast(r.error || 'Unavailable', 'warning'); };
  const saveSlug = async () => { try { await platformJson('/api/platform/domains', { method: 'POST', body: JSON.stringify({ action: 'subdomain', slug }) }); showToast('Subdomain saved', 'success'); reload(); } catch (e) { showToast(e instanceof Error ? e.message : 'Failed', 'error'); } };
  const connect = async () => { try { const r = await platformJson<any>('/api/platform/domains', { method: 'POST', body: JSON.stringify({ action: 'custom_domain', custom_domain: custom }) }); setInstructions(r.dns_instructions); showToast('Domain pending verification', 'success'); reload(); } catch (e) { showToast(e instanceof Error ? e.message : 'Failed', 'error'); } };
  const verify = async (id: string) => { try { const r = await platformJson<any>('/api/platform/domains', { method: 'POST', body: JSON.stringify({ action: 'verify', domain_id: id }) }); showToast(r.verified ? 'Domain verified ✓' : 'Not pointing here yet — DNS can take a few minutes', r.verified ? 'success' : 'warning'); reload(); } catch (e) { showToast(e instanceof Error ? e.message : 'Failed', 'error'); } };
  const remove = async () => { if (!removeId) return; try { await platformJson(`/api/platform/domains?id=${removeId}`, { method: 'DELETE' }); showToast('Domain removed', 'success'); reload(); } catch (e) { showToast(e instanceof Error ? e.message : 'Failed', 'error'); } setRemoveId(null); };

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div className="pf-card" style={{ display: 'grid', gap: 10 }}>
        <h3 style={{ margin: 0 }}>Subdomain</h3>
        <p style={{ color: 'var(--text-secondary)', margin: 0, fontSize: 14 }}>Your live store address. Reserved names (admin, api, www, app, mail…) are blocked.</p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><input className="pf-input" style={{ maxWidth: 320 }} value={slug} onChange={(e) => onSlug(e.target.value)} placeholder="mybrand" /><span style={{ alignSelf: 'center', color: slugOk === false ? 'red' : slugOk ? 'green' : 'var(--text-secondary)' }}>{slugOk === null ? `.${host}` : slugOk ? '✓ Available' : '✗ Unavailable'}</span><button className="pf-btn pf-btn-primary" disabled={!slugOk} onClick={saveSlug}>Save subdomain</button></div>
      </div>
      <div className="pf-card" style={{ display: 'grid', gap: 10 }}>
        <h3 style={{ margin: 0 }}>Custom domain (eligible plans)</h3>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><input className="pf-input" style={{ maxWidth: 320 }} value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="mybrand.com" /><button className="pf-btn" onClick={connect}>Connect domain</button></div>
        {instructions && <pre style={{ whiteSpace: 'pre-wrap', background: 'var(--bg-container)', padding: 12, borderRadius: 10, fontSize: 13 }}>{JSON.stringify(instructions, null, 2)}</pre>}
        <ol style={{ color: 'var(--text-secondary)', fontSize: 14 }}><li>Add the <strong>TXT</strong> record <code>_pf-verify.&lt;your-domain&gt;</code> shown after connecting.</li><li>Point the domain: <strong>CNAME</strong> to <code>target.{host}</code> (or A-record per README/Vercel instructions).</li><li>Click <strong>Verify</strong> — we check DNS server-side and enable SSL when it resolves.</li></ol>
      </div>
      <div className="pf-card"><h3 style={{ marginTop: 0 }}>Your domains</h3>
        {me.domains.length === 0 ? <p style={{ color: 'var(--text-secondary)' }}>None yet.</p> : <table className="pf-table"><thead><tr><th>Subdomain</th><th>Custom domain</th><th>Verification</th><th>SSL</th><th /></tr></thead><tbody>
          {me.domains.map((d) => <tr key={d.id}><td>{d.subdomain_slug ? `${d.subdomain_slug}.${host}` : '—'}</td><td>{d.custom_domain || '—'}</td><td><StatusBadge status={d.verification_status} /></td><td><StatusBadge status={d.ssl_status} /></td>
            <td style={{ display: 'flex', gap: 6 }}>{d.custom_domain && <button className="pf-btn" onClick={() => verify(d.id)}>Verify DNS</button>}<button className="pf-btn pf-btn-danger" onClick={() => setRemoveId(d.id)}>Remove</button></td></tr>)}
        </tbody></table>}
      </div>
      <ConfirmModal open={!!removeId} title="Remove domain?" body="Your store will stop resolving on this address until you reconnect it." confirmLabel="Remove" danger onCancel={() => setRemoveId(null)} onConfirm={remove} />
    </div>
  );
}
