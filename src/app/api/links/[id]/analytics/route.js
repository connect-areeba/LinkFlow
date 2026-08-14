import { NextResponse } from 'next/server';
import supabase from '@/lib/supabase';

export async function GET(request, { params }) {
  const { id } = await params;
  const { searchParams } = new URL(request.url);
  const edit_token = searchParams.get('edit_token');

  if (!edit_token) {
    return NextResponse.json({ error: 'edit_token is required' }, { status: 401 });
  }

  // Verify ownership
  const { data: link, error: linkError } = await supabase
    .from('links')
    .select('*')
    .eq('id', id)
    .single();

  if (linkError || !link) {
    return NextResponse.json({ error: 'Link not found' }, { status: 404 });
  }

  if (link.edit_token !== edit_token) {
    return NextResponse.json({ error: 'Invalid edit token' }, { status: 403 });
  }

  // Fetch all clicks for this link
  const { data: clicks, error: clicksError } = await supabase
    .from('clicks')
    .select('*')
    .eq('link_id', id)
    .order('clicked_at', { ascending: false });

  if (clicksError) {
    console.error(clicksError);
    return NextResponse.json({ error: 'Failed to fetch analytics' }, { status: 500 });
  }

  // Aggregate: clicks per day
  const clicksByDay = {};
  clicks.forEach((click) => {
    const day = click.clicked_at.split('T')[0]; // YYYY-MM-DD
    clicksByDay[day] = (clicksByDay[day] || 0) + 1;
  });

  // Aggregate: top referrers
  const referrerCounts = {};
  clicks.forEach((click) => {
    const ref = click.referrer || 'Direct';
    referrerCounts[ref] = (referrerCounts[ref] || 0) + 1;
  });

return NextResponse.json({
    link_id: id,
    destination_url: link.destination_url,
    total_clicks: link.click_count,
    created_at: link.created_at,
    expires_at: link.expires_at,
    max_clicks: link.max_clicks,
    is_active: link.is_active,
    clicks_by_day: clicksByDay,
    top_referrers: referrerCounts,
    recent_clicks: clicks.slice(0, 20),
});
}