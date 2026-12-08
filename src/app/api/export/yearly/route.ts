import { NextResponse } from 'next/server';
import { createServerSupabase } from '../../../../lib/supabase/server';

function safeCsvCell(value: unknown): string {
  let str = String(value ?? '');
  // Prevent CSV formula injection in Excel
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export async function GET(req: Request) {
  const supabase = await createServerSupabase();
  const { data: { user }, error: authErr } = await supabase.auth.getUser();
  if (authErr || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, username, role, assigned_line, is_active')
    .eq('id', user.id)
    .single();

  if (!profile || !profile.is_active) {
    return NextResponse.json({ error: 'Account disabled' }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const year = parseInt(searchParams.get('year') || String(new Date().getFullYear()), 10);
  const startDate = searchParams.get('start') || `${year}-01-01`;
  const endDate = searchParams.get('end') || `${year}-12-31`;
  const lineParam = searchParams.get('line') || 'ALL';

  // Enforce line restriction for writers
  const effectiveLine = profile.role === 'writer'
    ? String(profile.assigned_line)
    : lineParam;

  let query = supabase
    .from('production_entries')
    .select(`
      prod_date,
      line_no,
      card_no,
      section,
      optn_code,
      machine,
      operation,
      sam,
      target,
      working_hours,
      h1, h2, h3, h4, h5, h6, h7, h8, h9,
      total_prod,
      sam_produced,
      sing,
      remarks,
      employees!inner(name, doj, grade)
    `)
    .gte('prod_date', startDate)
    .lte('prod_date', endDate)
    .order('prod_date', { ascending: true })
    .order('line_no', { ascending: true })
    .order('card_no', { ascending: true });

  if (effectiveLine !== 'ALL') {
    query = query.eq('line_no', parseInt(effectiveLine, 10));
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const header = [
    'SR', 'DATE', 'LINE NO', 'CARD NO', 'NAME', 'DOJ', 'GRADE', 'SECTION',
    'OPTN CODE', 'MACHINE', 'OPERATION', 'SAM', 'TARGET', 'WORKING HOURS',
    'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'H7', 'H8', 'H9',
    'TOTAL PROD', 'SAM PRODUCED', 'EFF %', 'SING', 'REMARKS'
  ];

  const rows = [header.map(safeCsvCell).join(',')];
  (data || []).forEach((r: Record<string, unknown>, idx: number) => {
    const emp = (r.employees as Record<string, unknown>) || {};
    const mins = Number(r.working_hours || 0) * 60;
    const eff = mins > 0 ? ((Number(r.sam_produced || 0) / mins) * 100).toFixed(1) : '0.0';
    rows.push([
      idx + 1,
      r.prod_date,
      r.line_no,
      r.card_no,
      emp.name || '',
      emp.doj || '',
      emp.grade || '',
      r.section,
      r.optn_code,
      r.machine,
      r.operation,
      r.sam,
      r.target,
      r.working_hours,
      r.h1, r.h2, r.h3, r.h4, r.h5, r.h6, r.h7, r.h8, r.h9,
      r.total_prod,
      r.sam_produced,
      `${eff}%`,
      r.sing,
      r.remarks
    ].map(safeCsvCell).join(','));
  });

  await supabase.from('audit_logs').insert({
    actor_id: profile.id,
    actor_username: profile.username,
    action: 'EXPORT_YEARLY_CSV',
    target_scope: `Line:${effectiveLine} (${startDate} to ${endDate})`,
    details: { rowCount: (data || []).length }
  });

  const filename = `ppc_production_${effectiveLine === 'ALL' ? 'ALL_14_LINES' : 'LINE_' + effectiveLine}_${startDate}_to_${endDate}.csv`;
  return new NextResponse(rows.join('\r\n'), {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store'
    }
  });
}
