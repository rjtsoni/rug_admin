import React, { useEffect, useState } from 'react';
import { CalendarDays, Mail, MessageSquareText, Phone, RefreshCw } from 'lucide-react';
import './ContactAdmin.css';

const apiBase = import.meta.env.DEV ? (import.meta.env.VITE_API_URL || 'http://localhost:4000') : 'https://api.tanurugs.com';

export default function InquiriesAdmin() {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    if (query.trim() === search) return;
    const timer = setTimeout(() => { setSearch(query.trim()); setPage(1); }, 300);
    return () => clearTimeout(timer);
  }, [query, search]);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError('');
    const params = new URLSearchParams({ page: String(page), limit: String(limit), search });
    fetch(`${apiBase}/api/admin/inquiries?${params}`, { credentials: 'include', signal: controller.signal })
      .then(async response => {
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || 'Could not load inquiries.');
        if (controller.signal.aborted) return;
        setMessages(Array.isArray(data.items) ? data.items : []);
        setTotal(Number(data.total) || 0);
        setTotalPages(Number(data.totalPages) || 1);
        if (page > data.totalPages) setPage(data.totalPages || 1);
      })
      .catch(err => { if (!controller.signal.aborted) setError(err.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [page, limit, search, refresh]);
  const filtered = messages;
  const load = () => setRefresh(value => value + 1);
  return <section className="contact-admin">
    <header className="contact-admin-header"><div><span>STOREFRONT</span><h2>Inquiry</h2><p>Customer contact messages and custom bench quote requests.</p></div><button type="button" className="contact-admin-refresh" onClick={load} disabled={loading}><RefreshCw size={16} /> Refresh</button></header>
    <label className="contact-admin-fields"><span>Search inquiries</span><input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Name, email or message" /></label>
    <section className="contact-admin-messages"><header><div><h3>Customer inquiries</h3><p>{total} received</p></div></header>
      {error && <p className="contact-admin-error" role="alert">{error}</p>}
      {loading ? <p className="contact-admin-loading">Loading inquiries…</p> : filtered.length ? <div className="contact-admin-message-list">{filtered.map(item => <article key={item._id}>
        <div className="contact-admin-message-heading"><b><MessageSquareText size={16} />{item.subject || 'Contact enquiry'}</b><time><CalendarDays size={14} />{item.createdAt ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(item.createdAt)) : '—'}</time></div>
        <div className="contact-admin-sender"><strong>{item.name}</strong><a href={`mailto:${item.email}`}><Mail size={14} />{item.email}</a>{item.phone && <a href={`tel:${item.phone}`}><Phone size={14} />{item.phone}</a>}</div>
        <p>{item.message}</p>
      </article>)}</div> : <p className="contact-admin-empty">{query ? 'No matching inquiries.' : 'No inquiries received yet.'}</p>}
      <nav aria-label="Inquiry pagination" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12, marginTop: 20 }}>
        <label>Per page <select value={limit} onChange={event => { setLimit(Number(event.target.value)); setPage(1); }}>{[10, 20, 50, 100].map(n => <option key={n} value={n}>{n}</option>)}</select></label>
        <button type="button" className="contact-admin-refresh" disabled={loading || page <= 1} onClick={() => setPage(p => p - 1)}>Previous</button>
        <span>Page {page} of {totalPages}</span>
        <button type="button" className="contact-admin-refresh" disabled={loading || page >= totalPages} onClick={() => setPage(p => p + 1)}>Next</button>
      </nav>
    </section>
  </section>;
}
