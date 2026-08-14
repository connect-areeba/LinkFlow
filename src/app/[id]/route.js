import { NextResponse } from 'next/server';
import supabase from '@/lib/supabase';
import { UAParser } from 'ua-parser-js';

export async function GET(request, { params }) {
  const { id } = await params;

  // 1. Look up the link
  const { data: link, error } = await supabase
    .from('links')
    .select('*')
    .eq('id', id)
    .single();

  if (error || !link) {
    return new NextResponse('Link not found', { status: 404 });
  }

  // 2. Check if inactive
  if (!link.is_active) {
    return new NextResponse('This link has been disabled', { status: 410 });
  }

  // 3. Check expiry
  if (link.expires_at && new Date(link.expires_at) < new Date()) {
    return new NextResponse('This link has expired', { status: 410 });
  }

  // 4. Check max clicks
  if (link.max_clicks !== null && link.click_count >= link.max_clicks) {
    return new NextResponse('This link has reached its click limit', { status: 410 });
  }

  // 5. If password protected, show a password page instead of redirecting
  if (link.password_hash) {
    return new NextResponse(
      `
      <html>
        <body style="font-family: sans-serif; max-width: 400px; margin: 100px auto;">
          <h2>Password Required</h2>
          <form method="POST" action="/api/links/${id}/verify">
            <input type="password" name="password" placeholder="Enter password" required
              style="padding: 8px; width: 100%; margin-bottom: 10px;" />
            <button type="submit" style="padding: 8px 16px;">Continue</button>
          </form>
        </body>
      </html>
      `,
      { headers: { 'Content-Type': 'text/html' } }
    );
  }

  // 6. Log the click (fire and forget, don't block the redirect)
  const userAgent = request.headers.get('user-agent') || '';
  const referrer = request.headers.get('referer') || null;

  const parser = new UAParser(userAgent);
  const device = parser.getDevice().type || 'desktop';
  const browser = parser.getBrowser().name || 'Unknown';

  supabase.from('clicks').insert({
  link_id: id,
  referrer,
  device,
  browser,
  }).then(() => {});

  supabase
    .from('links')
    .update({ click_count: link.click_count + 1 })
    .eq('id', id)
    .then(() => {});

  // 7. Redirect
  return NextResponse.redirect(link.destination_url);
}