'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { createClient } from '../lib/supabase/client';

type Profile = { id: string; username: string; role: 'admin' | 'writer'; assigned_line: number | null; display_name: string; is_active: boolean };
type Employee = { id?: string; line_no: number; card_no: string; name: string; doj: string; grade: string; section: string; optn_code: string; machine: string; operation: string; sam: number; is_active?: boolean };
type Entry = { id?: string; prod_date: string; line_no: number; card_no: string; section: string; optn_code: string; machine: string; operation: string; sam: number; target: number; custom_target: boolean; working_hours: number; custom_hours: boolean; h1: number; h2: number; h3: number; h4: number; h5: number; h6: number; h7: number; h8: number; h9: number; total_prod?: number; sam_produced?: number; sing: string; remarks: string };
type Shift = { prod_date: string; line_no: number; supervisor: string; working_minutes: number };
type Tab = 'entry' | 'employees' | 'summary';

const inputStyle: React.CSSProperties = { padding: '8px', border: '1px solid #cbd5e1', borderRadius: 6, minWidth: 70, width: '100%' };
const buttonStyle: React.CSSProperties = { padding: '9px 13px', border: 0, borderRadius: 7, background: '#1e40af', color: '#fff', fontWeight: 600, cursor: 'pointer' };
const secondaryStyle: React.CSSProperties = { ...buttonStyle, background: '#e2e8f0', color: '#1e293b' };
const panelStyle: React.CSSProperties = { background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12, padding: 16 };
const today = () => new Date().toLocaleDateString('en-CA');
const emptyEntry = (date: string, line: number, e?: Employee): Entry => ({
  prod_date: date, line_no: line, card_no: e?.card_no || '', section: e?.section || '', optn_code: e?.optn_code || '',
  machine: e?.machine || '', operation: e?.operation || '', sam: Number(e?.sam || 0), target: 0,
  custom_target: false, working_hours: 9, custom_hours: false,
  h1: 0, h2: 0, h3: 0, h4: 0, h5: 0, h6: 0, h7: 0, h8: 0, h9: 0, sing: '', remarks: ''
});
const num = (v: unknown) => Number(v) || 0;

export default function HomePage() {
  const supabase = useMemo(() => createClient(), []);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [tab, setTab] = useState<Tab>('entry');
  const [date, setDate] = useState(today());
  const [line, setLine] = useState(1);
  const [minutes, setMinutes] = useState(480);
  const [supervisor, setSupervisor] = useState('');
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [allEntries, setAllEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [employeeForm, setEmployeeForm] = useState<Employee>({ line_no: 1, card_no: '', name: '', doj: '', grade: '', section: '', optn_code: '', machine: '', operation: '', sam: 0, is_active: true });
  const [year, setYear] = useState(new Date().getFullYear());

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) return;
      const { data } = await supabase.from('profiles').select('*').eq('id', user.id).single();
      if (data?.is_active) { setProfile(data as Profile); if (data.role === 'writer' && data.assigned_line) setLine(data.assigned_line); }
    });
  }, [supabase]);

  const loadEmployees = useCallback(async () => {
    if (!profile) return;
    let q = supabase.from('employees').select('*').eq('is_active', true).order('line_no').order('card_no');
    if (profile.role === 'writer') q = q.eq('line_no', profile.assigned_line || -1);
    const { data, error: err } = await q;
    if (err) setMessage(err.message); else setEmployees((data || []) as Employee[]);
  }, [profile, supabase]);

  const loadDay = useCallback(async () => {
    if (!profile) return;
    setLoading(true); setMessage('');
    const selectedLine = profile.role === 'writer' ? (profile.assigned_line || line) : line;
    const [{ data: emp, error: empErr }, { data: prod, error: prodErr }, { data: shift, error: shiftErr }] = await Promise.all([
      supabase.from('employees').select('*').eq('is_active', true).eq('line_no', selectedLine).order('card_no'),
      supabase.from('production_entries').select('*').eq('prod_date', date).eq('line_no', selectedLine).order('card_no'),
      supabase.from('shift_meta').select('*').eq('prod_date', date).eq('line_no', selectedLine).maybeSingle()
    ]);
    if (empErr || prodErr || shiftErr) setMessage(empErr?.message || prodErr?.message || shiftErr?.message || '');
    const empRows = (emp || []) as Employee[];
    setEmployees(prev => profile.role === 'writer' ? empRows : [...prev.filter(x => x.line_no !== selectedLine), ...empRows]);
    setMinutes(num((shift as Shift | null)?.working_minutes) || 480);
    setSupervisor((shift as Shift | null)?.supervisor || '');
    const saved = (prod || []) as Entry[];
    const byCard = new Map(saved.map(x => [x.card_no, x]));
    setEntries(Array.from({ length: 45 }, (_, i) => {
      const employee = empRows[i];
      const row = employee ? byCard.get(employee.card_no) : undefined;
      return row || emptyEntry(date, selectedLine, employee);
    }));
    setLoading(false);
  }, [date, line, profile, supabase]);

  useEffect(() => { if (profile) { loadEmployees(); loadDay(); } }, [profile, loadEmployees, loadDay]);

  const loadYear = useCallback(async () => {
    if (!profile) return;
    let q = supabase.from('production_entries').select('prod_date,line_no,card_no,sam,h1,h2,h3,h4,h5,h6,h7,h8,h9,working_hours').gte('prod_date', year + '-01-01').lte('prod_date', year + '-12-31');
    if (profile.role === 'writer') q = q.eq('line_no', profile.assigned_line || -1);
    const { data, error: err } = await q;
    if (err) { setMessage(err.message); return; }
    setAllEntries((data || []) as Entry[]);
  }, [profile, supabase, year]);
  useEffect(() => { if (profile && tab === 'summary') loadYear(); }, [profile, tab, loadYear]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault(); setError('');
    const { data, error: authErr } = await supabase.auth.signInWithPassword({ email, password });
    if (authErr || !data.user) { setError(authErr?.message || 'Invalid credentials'); return; }
    const { data: prof } = await supabase.from('profiles').select('*').eq('id', data.user.id).single();
    if (!prof || !prof.is_active) { await supabase.auth.signOut(); setError('Account disabled or profile missing'); return; }
    setProfile(prof as Profile);
  }
  async function logout() { await supabase.auth.signOut(); setProfile(null); }

  function patchRow(index: number, patch: Partial<Entry>) {
    setEntries(old => old.map((r, i) => i === index ? { ...r, ...patch } : r));
  }
  function selectEmployee(index: number, card: string) {
    const emp = employees.find(e => e.card_no === card);
    const old = entries[index];
    patchRow(index, { ...emptyEntry(date, line, emp), ...old, card_no: card, section: emp?.section || '', optn_code: emp?.optn_code || '', machine: emp?.machine || '', operation: emp?.operation || '', sam: num(emp?.sam) });
  }
  const rowTotals = (r: Entry) => {
    const production = [r.h1,r.h2,r.h3,r.h4,r.h5,r.h6,r.h7,r.h8,r.h9].reduce((a,b)=>a+num(b),0);
    const samProduced = production * num(r.sam);
    const available = num(r.working_hours) * num(minutes) / 9;
    const target = num(r.target) || (num(r.sam) > 0 ? available / num(r.sam) : 0);
    return { production, samProduced, target, efficiency: available > 0 ? samProduced / available * 100 : 0 };
  };
  const totals = useMemo(() => entries.reduce((a,r) => { const t=rowTotals(r); if(r.card_no) { a.people++; a.production+=t.production; a.sam+=t.samProduced; a.available+=num(r.working_hours)*minutes/9; } return a; }, { people:0, production:0, sam:0, available:0 }), [entries, minutes]);
  const avgEfficiency = totals.available ? totals.sam / totals.available * 100 : 0;

  async function saveProduction() {
    if (!profile) return;
    setLoading(true); setMessage('');
    const selectedLine = profile.role === 'writer' ? (profile.assigned_line || line) : line;
    const { error: shiftErr } = await supabase.from('shift_meta').upsert({ prod_date: date, line_no: selectedLine, supervisor, working_minutes: minutes, updated_by: profile.id }, { onConflict: 'prod_date,line_no' });
    if (shiftErr) { setLoading(false); setMessage('Shift details: ' + shiftErr.message); return; }
    const payload = entries.filter(r => r.card_no).map(r => {
      const t = rowTotals(r);
      return { prod_date: date, line_no: selectedLine, card_no: r.card_no, section: r.section || '', optn_code: r.optn_code || '', machine: r.machine || '', operation: r.operation || '', sam: num(r.sam), target: t.target, custom_target: !!r.custom_target, working_hours: num(r.working_hours), custom_hours: !!r.custom_hours, h1:num(r.h1),h2:num(r.h2),h3:num(r.h3),h4:num(r.h4),h5:num(r.h5),h6:num(r.h6),h7:num(r.h7),h8:num(r.h8),h9:num(r.h9), sing:r.sing || '', remarks:r.remarks || '', updated_by: profile.id };
    });
    const { error: saveErr } = await supabase.from('production_entries').upsert(payload, { onConflict: 'prod_date,line_no,card_no' });
    setLoading(false);
    if (saveErr) setMessage('Production save failed: ' + saveErr.message);
    else { setMessage('Saved successfully to Supabase.'); await loadDay(); }
  }

  function downloadCsv(filename: string, rows: (string | number)[][]) {
    const csv = rows.map(row => row.map(v => '"' + String(v ?? '').replace(/"/g, '""') + '"').join(',')).join('\r\n');
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = filename; a.click(); URL.revokeObjectURL(url);
  }
  async function saveEmployee() {
    if (!employeeForm.card_no.trim() || !employeeForm.name.trim()) { setMessage('Card No. and Name are required.'); return; }
    const record = { ...employeeForm, card_no: employeeForm.card_no.trim(), name: employeeForm.name.trim(), created_by: profile?.id };
    const { error: err } = await supabase.from('employees').upsert(record, { onConflict: 'card_no' });
    if (err) setMessage(err.message); else { setMessage('Employee saved in Supabase.'); setEmployeeForm({ line_no: line, card_no:'', name:'', doj:'', grade:'', section:'', optn_code:'', machine:'', operation:'', sam:0, is_active:true }); await loadEmployees(); await loadDay(); }
  }
  async function importEmployees(file?: File) {
    if (!file) return;
    const text = await file.text();
    const lines = text.split(/\r?\n/).filter(Boolean);
    const parse = (line: string) => {
      const out: string[] = []; let value = ''; let quoted = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"' && quoted && line[i + 1] === '"') { value += '"'; i++; }
        else if (ch === '"') quoted = !quoted;
        else if (ch === ',' && !quoted) { out.push(value.trim()); value = ''; }
        else value += ch;
      }
      out.push(value.trim()); return out;
    };
    const headers = parse(lines.shift() || '').map(x => x.toLowerCase().replace(/[^a-z0-9]/g, ''));
    const idx = (names: string[]) => headers.findIndex(h => names.includes(h));
    const records = lines.map(l => {
      const c = parse(l);
      const get = (names: string[]) => { const i = idx(names); return i >= 0 ? (c[i] || '') : ''; };
      return {
        line_no: num(get(['lineno', 'line'])), card_no: get(['cardno', 'cardnumber', 'card']),
        name: get(['name', 'employeename']), doj: get(['doj', 'dateofjoining']),
        grade: get(['grade']), section: get(['section']), optn_code: get(['optncode', 'operationcode', 'optcode']),
        machine: get(['machine']), operation: get(['operation', 'operationname']), sam: num(get(['sam'])), is_active: true
      };
    }).filter(x => x.line_no >= 1 && x.line_no <= 14 && x.card_no && x.name);
    if (!records.length) { setMessage('No valid rows. Required CSV headers: Line No, Card No, Name, SAM.'); return; }
    const { error: err } = await supabase.from('employees').upsert(records, { onConflict:'card_no' });
    if (err) setMessage(err.message); else { setMessage(records.length + ' employee records imported to Supabase.'); await loadEmployees(); await loadDay(); }
  }

  if (!profile) return <main style={{minHeight:'90vh',display:'flex',alignItems:'center',justifyContent:'center',padding:20}}><form onSubmit={handleLogin} style={{width:'100%',maxWidth:400,...panelStyle}}><h1 style={{marginTop:0,fontSize:20}}>Hourly Production Management</h1><p style={{color:'#64748b'}}>Sign in with your Supabase account</p><input type="email" placeholder="Email" value={email} onChange={e=>setEmail(e.target.value)} required style={{...inputStyle,marginBottom:10}}/><input type="password" placeholder="Password" value={password} onChange={e=>setPassword(e.target.value)} required style={{...inputStyle,marginBottom:12}}/><button type="submit" style={{...buttonStyle,width:'100%'}}>Sign In</button>{error&&<p style={{color:'#b91c1c'}}>{error}</p>}</form></main>;

  const activeLine = profile.role === 'writer' ? (profile.assigned_line || line) : line;
  const monthly = new Map<string,{people:Set<string>;prod:number;sam:number;available:number;days:Set<string>}>();
  allEntries.forEach(r=>{const key=r.prod_date.slice(0,7)+'|'+r.line_no;const x=monthly.get(key)||{people:new Set<string>(),prod:0,sam:0,available:0,days:new Set<string>()};const p=[r.h1,r.h2,r.h3,r.h4,r.h5,r.h6,r.h7,r.h8,r.h9].reduce((a,b)=>a+num(b),0);x.people.add(r.card_no);x.prod+=p;x.sam+=p*num(r.sam);x.available+=num(r.working_hours)*480/9;x.days.add(r.prod_date);monthly.set(key,x);});

  return <main style={{maxWidth:1600,margin:'0 auto',padding:16,display:'flex',flexDirection:'column',gap:14}}>
    <header style={{...panelStyle,display:'flex',justifyContent:'space-between',alignItems:'center',gap:12,flexWrap:'wrap'}}>
      <div><h1 style={{margin:0,fontSize:19}}>Hourly Production Management System</h1><small style={{color:'#64748b'}}>{profile.display_name} • {profile.role.toUpperCase()} • Supabase connected</small></div>
      <div style={{display:'flex',gap:8,alignItems:'center',flexWrap:'wrap'}}>{tab==='summary'&&<select value={year} onChange={e=>setYear(Number(e.target.value))} style={inputStyle}>{[2024,2025,2026,2027].map(y=><option key={y}>{y}</option>)}</select>}<button onClick={logout} style={{...secondaryStyle,background:'#fee2e2',color:'#991b1b'}}>Logout</button></div>
    </header>
    <nav style={{display:'flex',gap:8,flexWrap:'wrap'}}>{([['entry','Hourly Production Entry'],['employees','Employee Master'],['summary','Reports & Summary']] as [Tab,string][]).map(([key,label])=><button key={key} onClick={()=>setTab(key)} style={{...buttonStyle,background:tab===key?'#1e40af':'#e2e8f0',color:tab===key?'#fff':'#1e293b'}}>{label}</button>)}</nav>
    {message&&<div style={{...panelStyle,color:message.toLowerCase().includes('failed')||message.toLowerCase().includes('error')?'#b91c1c':'#166534'}}>{message}</div>}
    {tab==='entry'&&<>
      <section style={panelStyle}><h2 style={{marginTop:0,fontSize:16}}>Production Selection</h2><div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(170px,1fr))',gap:12}}>
        <label>Production Date<input type="date" value={date} onChange={e=>setDate(e.target.value)} style={inputStyle}/></label>
        <label>Production Line<select value={activeLine} disabled={profile.role==='writer'} onChange={e=>setLine(Number(e.target.value))} style={inputStyle}>{Array.from({length:14},(_,i)=><option key={i+1} value={i+1}>Line {i+1}</option>)}</select></label>
        <label>Supervisor<input value={supervisor} onChange={e=>setSupervisor(e.target.value)} style={inputStyle}/></label>
        <label>Working Minutes / Employee<input type="number" min="60" max="900" value={minutes} onChange={e=>setMinutes(num(e.target.value))} style={inputStyle}/></label>
      </div><p style={{fontSize:12,color:'#64748b'}}>Select a date and line. Production is stored by date, line and employee card number.</p></section>
      <section style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(150px,1fr))',gap:10}}>{[['Employees',totals.people],['Total Production',totals.production],['SAM Produced',totals.sam.toFixed(2)],['Average Efficiency',avgEfficiency.toFixed(1)+'%']].map(([label,value])=><div key={String(label)} style={panelStyle}><small style={{color:'#64748b'}}>{label}</small><div style={{fontSize:24,fontWeight:700,marginTop:6}}>{value}</div></div>)}</section>
      <section style={panelStyle}><div style={{display:'flex',justifyContent:'space-between',gap:10,flexWrap:'wrap',alignItems:'center'}}><h2 style={{margin:0,fontSize:16}}>Employee Hourly Production Details — Line {activeLine}</h2><button onClick={saveProduction} disabled={loading} style={buttonStyle}>{loading?'Saving...':'Save Production to Database'}</button></div>
        <div style={{overflowX:'auto',marginTop:12}}><table style={{borderCollapse:'collapse',minWidth:1900,width:'100%',fontSize:12}}><thead><tr>{['Sr','Card No','Name','DOJ','Grade','Code','Machine','Operation','SAM','Target','Hours','H1','H2','H3','H4','H5','H6','H7','H8','H9','Production','SAM Produced','Eff %','Sing','Remarks'].map(h=><th key={h} style={{position:'sticky',top:0,background:'#17365d',color:'#fff',padding:7}}>{h}</th>)}</tr></thead><tbody>{entries.map((r,i)=>{const emp=employees.find(e=>e.card_no===r.card_no);const t=rowTotals(r);return <tr key={i}>{<td style={{padding:5,borderBottom:'1px solid #e2e8f0'}}>{i+1}</td>}<td style={{padding:4}}><select value={r.card_no} onChange={e=>selectEmployee(i,e.target.value)} style={{...inputStyle,minWidth:125}}><option value="">Select Card</option>{employees.filter(e=>e.line_no===activeLine || e.card_no===r.card_no).map(e=><option key={e.card_no} value={e.card_no}>{e.card_no}</option>)}</select></td><td>{emp?.name||''}</td><td>{emp?.doj||''}</td><td>{emp?.grade||''}</td><td>{emp?.optn_code||''}</td><td>{emp?.machine||''}</td><td>{emp?.operation||''}</td><td>{r.sam}</td><td>{t.target.toFixed(1)}</td><td><input type="number" min="0" max="9" step=".25" value={r.working_hours} onChange={e=>patchRow(i,{working_hours:num(e.target.value)})} style={{...inputStyle,width:65}}/></td>{Array.from({length:9},(_,h)=><td key={h}><input type="number" min="0" value={r[('h'+(h+1)) as keyof Entry] as number} onChange={e=>patchRow(i,{[('h'+(h+1))]:num(e.target.value)} as Partial<Entry>)} style={{...inputStyle,width:55}}/></td>)}<td style={{fontWeight:700}}>{t.production}</td><td>{t.samProduced.toFixed(2)}</td><td>{t.efficiency.toFixed(1)}%</td><td><input value={r.sing} onChange={e=>patchRow(i,{sing:e.target.value})} style={{...inputStyle,width:80}}/></td><td><input value={r.remarks} onChange={e=>patchRow(i,{remarks:e.target.value})} style={{...inputStyle,minWidth:130}}/></td></tr>})}</tbody></table></div>
        <div style={{display:'flex',gap:8,marginTop:12,flexWrap:'wrap'}}><button onClick={saveProduction} disabled={loading} style={buttonStyle}>{loading?'Saving...':'Save Current Line'}</button><button onClick={()=>downloadCsv('Line_'+activeLine+'_'+date+'.csv',[['Date','Line','Card No','SAM','Working Hours','H1','H2','H3','H4','H5','H6','H7','H8','H9','Production','SAM Produced','Efficiency','Sing','Remarks'],...entries.filter(r=>r.card_no).map(r=>{const t=rowTotals(r);return [date,activeLine,r.card_no,r.sam,r.working_hours,r.h1,r.h2,r.h3,r.h4,r.h5,r.h6,r.h7,r.h8,r.h9,t.production,t.samProduced,t.efficiency,r.sing,r.remarks]})])} style={secondaryStyle}>Export Line CSV</button><button onClick={()=>window.print()} style={secondaryStyle}>Print</button></div>
      </section>
    </>}
    {tab==='employees'&&<section style={panelStyle}><h2 style={{marginTop:0,fontSize:16}}>Employee Master — Supabase</h2><div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(150px,1fr))',gap:10,marginBottom:12}}>
      <label>Line<select value={employeeForm.line_no} onChange={e=>setEmployeeForm({...employeeForm,line_no:num(e.target.value)})} style={inputStyle}>{Array.from({length:14},(_,i)=><option key={i+1} value={i+1}>Line {i+1}</option>)}</select></label>
      {([['card_no','Card No'],['name','Employee Name'],['doj','DOJ'],['grade','Grade'],['section','Section'],['optn_code','Operation Code'],['machine','Machine'],['operation','Operation']] as [keyof Employee,string][]).map(([key,label])=><label key={key}>{label}<input value={String(employeeForm[key]||'')} onChange={e=>setEmployeeForm({...employeeForm,[key]:e.target.value})} style={inputStyle}/></label>)}
      <label>SAM<input type="number" min="0" step=".01" value={employeeForm.sam} onChange={e=>setEmployeeForm({...employeeForm,sam:num(e.target.value)})} style={inputStyle}/></label>
    </div><div style={{display:'flex',gap:8,flexWrap:'wrap',marginBottom:14}}><button onClick={saveEmployee} style={buttonStyle}>Save Employee</button><label style={secondaryStyle}>Import Employee CSV<input type="file" accept=".csv" onChange={e=>importEmployees(e.target.files?.[0])} style={{display:'block',maxWidth:220}}/></label><button onClick={()=>downloadCsv('Employee_Master_Template.csv',[['SR NO','Line No','Card No','Name','DOJ','GRADE','Section','Optn Code','Machine','OPERATION','SAM'],[1,1,'1001','Employee A','2024-01-01','G2','Sewing','OP01','SNLS','Joining',0.5]])} style={secondaryStyle}>Download CSV Template</button></div>
      <div style={{overflowX:'auto'}}><table style={{width:'100%',borderCollapse:'collapse',fontSize:12}}><thead><tr>{['Line','Card No','Name','DOJ','Grade','Section','Code','Machine','Operation','SAM','Status'].map(x=><th key={x} style={{textAlign:'left',padding:8,background:'#f1f5f9'}}>{x}</th>)}</tr></thead><tbody>{employees.map(e=><tr key={e.card_no} style={{borderBottom:'1px solid #e2e8f0'}}>{[e.line_no,e.card_no,e.name,e.doj,e.grade,e.section,e.optn_code,e.machine,e.operation,e.sam,e.is_active?'Active':'Inactive'].map((v,i)=><td key={i} style={{padding:8}}>{String(v??'')}</td>)}</tr>)}</tbody></table></div>
    </section>}
    {tab==='summary'&&<section style={panelStyle}><div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:10,flexWrap:'wrap'}}><h2 style={{margin:0,fontSize:16}}>Production Summary — {year}</h2><button onClick={()=>downloadCsv('Production_Summary_'+year+'.csv',[['Month','Line','Working Days','Operators','Total Production','SAM Produced','Avg Efficiency'],...Array.from(monthly.entries()).filter(([k])=>k.startsWith(String(year))).map(([k,v])=>{const [m,l]=k.split('|');return [m,'Line '+l,v.days.size,v.people.size,v.prod,v.sam,v.available?v.sam/v.available*100:0]})])} style={buttonStyle}>Download Year CSV</button></div><div style={{overflowX:'auto',marginTop:12}}><table style={{width:'100%',borderCollapse:'collapse',fontSize:13}}><thead><tr>{['Month','Line','Working Days','Operators','Total Production','SAM Produced','Avg Efficiency'].map(h=><th key={h} style={{textAlign:'left',padding:9,background:'#f1f5f9'}}>{h}</th>)}</tr></thead><tbody>{Array.from(monthly.entries()).filter(([k])=>k.startsWith(String(year))).length===0?<tr><td colSpan={7} style={{padding:20,textAlign:'center',color:'#64748b'}}>No production records found for {year}.</td></tr>:Array.from(monthly.entries()).filter(([k])=>k.startsWith(String(year))).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>{const [m,l]=k.split('|');return <tr key={k} style={{borderBottom:'1px solid #e2e8f0'}}><td style={{padding:9}}>{m}</td><td>Line {l}</td><td>{v.days.size}</td><td>{v.people.size}</td><td>{v.prod}</td><td>{v.sam.toFixed(2)}</td><td>{(v.available?v.sam/v.available*100:0).toFixed(1)}%</td></tr>})}</tbody></table></div></section>}
  </main>;
}
