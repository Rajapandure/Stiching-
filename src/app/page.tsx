'use client';

import { useEffect, useState } from 'react';
import { createClient } from '../lib/supabase/client';

type Profile = {
  id: string;
  username: string;
  role: 'admin' | 'writer';
  assigned_line: number | null;
  display_name: string;
  is_active: boolean;
};

type YearlyRow = {
  month_num: number;
  line_no: number;
  working_days: number;
  total_operators: number;
  total_production: number;
  total_sam_produced: number;
  avg_efficiency: number;
};

export default function HomePage() {
  const supabase = createClient();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
  const [yearlySummary, setYearlySummary] = useState<YearlyRow[]>([]);
  const [lineFilter, setLineFilter] = useState<string>('ALL');

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) return;
      const { data } = await supabase.from('profiles').select('*').eq('id', user.id).single();
      if (data && data.is_active) {
        setProfile(data as Profile);
        if (data.role === 'writer' && data.assigned_line) {
          setLineFilter(String(data.assigned_line));
        }
      }
    });
  }, [supabase]);

  useEffect(() => {
    if (!profile) return;
    supabase.rpc('get_yearly_summary', { p_year: selectedYear }).then(({ data }) => {
      if (data) setYearlySummary(data as YearlyRow[]);
    });
  }, [profile, selectedYear, supabase]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const { data, error: authErr } = await supabase.auth.signInWithPassword({ email, password });
    if (authErr || !data.user) {
      setError(authErr?.message || 'Invalid credentials');
      return;
    }
    const { data: prof } = await supabase.from('profiles').select('*').eq('id', data.user.id).single();
    if (!prof || !prof.is_active) {
      await supabase.auth.signOut();
      setError('Account disabled or profile missing');
      return;
    }
    setProfile(prof as Profile);
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    setProfile(null);
  }

  function downloadYearlyCsv() {
    const url = `/api/export/yearly?year=${selectedYear}&line=${encodeURIComponent(lineFilter)}`;
    window.location.href = url;
  }

  if (!profile) {
    return (
      <main style={{ minHeight: '90vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <form onSubmit={handleLogin} style={{ width: '100%', maxWidth: 400, background: '#fff', padding: 28, borderRadius: 12, border: '1px solid #e2e8f0' }}>
          <h1 style={{ margin: '0 0 6px', fontSize: 18 }}>PPC Production Control</h1>
          <p style={{ margin: '0 0 18px', color: '#475569' }}>Supabase Authenticated Login (Lines 1–14)</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <input type="email" placeholder="admin@factory.local" value={email} onChange={e => setEmail(e.target.value)} required style={{ padding: 10, borderRadius: 8, border: '1px solid #cbd5e1' }} />
            <input type="password" placeholder="Password" value={password} onChange={e => setPassword(e.target.value)} required style={{ padding: 10, borderRadius: 8, border: '1px solid #cbd5e1' }} />
            <button type="submit" style={{ padding: 10, borderRadius: 8, border: 'none', background: '#1e40af', color: '#fff', fontWeight: 600, cursor: 'pointer' }}>Sign In</button>
          </div>
          {error && <p style={{ color: '#b91c1c', marginTop: 12, fontWeight: 600 }}>{error}</p>}
        </form>
      </main>
    );
  }

  return (
    <main style={{ maxWidth: 1400, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
      <header style={{ background: '#fff', padding: '14px 20px', borderRadius: 12, border: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 16 }}>Hourly Production Management (Supabase Live)</h1>
          <span style={{ color: '#64748b', fontSize: 12 }}>{profile.display_name} &bull; {profile.role.toUpperCase()}</span>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <select value={selectedYear} onChange={e => setSelectedYear(Number(e.target.value))} style={{ padding: '7px 10px', borderRadius: 8, border: '1px solid #cbd5e1' }}>
            {[2024, 2025, 2026].map(y => <option key={y} value={y}>{y}</option>)}
          </select>
          {profile.role === 'admin' && (
            <select value={lineFilter} onChange={e => setLineFilter(e.target.value)} style={{ padding: '7px 10px', borderRadius: 8, border: '1px solid #cbd5e1' }}>
              <option value="ALL">All 14 Lines</option>
              {Array.from({ length: 14 }, (_, i) => i + 1).map(l => <option key={l} value={String(l)}>Line {l}</option>)}
            </select>
          )}
          <button onClick={downloadYearlyCsv} style={{ padding: '8px 14px', borderRadius: 8, border: 'none', background: '#1e40af', color: '#fff', fontWeight: 600, cursor: 'pointer' }}>
            Download {selectedYear} CSV
          </button>
          <button onClick={handleLogout} style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid #fecaca', background: '#fee2e2', color: '#b91c1c', fontWeight: 600, cursor: 'pointer' }}>
            Logout
          </button>
        </div>
      </header>

      <section style={{ background: '#fff', padding: 18, borderRadius: 12, border: '1px solid #e2e8f0' }}>
        <h2 style={{ margin: '0 0 12px', fontSize: 14 }}>Full-Year Summary ({selectedYear})</h2>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
            <thead>
              <tr style={{ background: '#f8fafc', borderBottom: '1px solid #cbd5e1' }}>
                <th style={{ padding: 8, textAlign: 'left' }}>Month</th>
                <th style={{ padding: 8, textAlign: 'left' }}>Line</th>
                <th style={{ padding: 8, textAlign: 'right' }}>Working Days</th>
                <th style={{ padding: 8, textAlign: 'right' }}>Operators</th>
                <th style={{ padding: 8, textAlign: 'right' }}>Total Prod</th>
                <th style={{ padding: 8, textAlign: 'right' }}>SAM Produced</th>
                <th style={{ padding: 8, textAlign: 'right' }}>Avg Eff %</th>
              </tr>
            </thead>
            <tbody>
              {yearlySummary.length === 0 ? (
                <tr><td colSpan={7} style={{ padding: 20, textAlign: 'center', color: '#64748b' }}>No production rows found for {selectedYear}.</td></tr>
              ) : yearlySummary.map((row, i) => (
                <tr key={i} style={{ borderBottom: '1px solid #e2e8f0' }}>
                  <td style={{ padding: 8 }}>Month {row.month_num}</td>
                  <td style={{ padding: 8 }}>Line {row.line_no}</td>
                  <td style={{ padding: 8, textAlign: 'right' }}>{row.working_days}</td>
                  <td style={{ padding: 8, textAlign: 'right' }}>{row.total_operators}</td>
                  <td style={{ padding: 8, textAlign: 'right', fontWeight: 600 }}>{row.total_production}</td>
                  <td style={{ padding: 8, textAlign: 'right' }}>{row.total_sam_produced}</td>
                  <td style={{ padding: 8, textAlign: 'right', fontWeight: 600 }}>{row.avg_efficiency}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
