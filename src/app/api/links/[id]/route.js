import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import supabase from '@/lib/supabase';

export async function PATCH(request, { params }) {
  const { id } = await params;

  try {
    const body = await request.json();
    const { edit_token, destination_url, password, expires_at, max_clicks, is_active } = body;

    if (!edit_token) {
      return NextResponse.json({ error: 'edit_token is required' }, { status: 401 });
    }

    // Fetch the link to verify ownership
    const { data: link, error: fetchError } = await supabase
      .from('links')
      .select('*')
      .eq('id', id)
      .single();

    if (fetchError || !link) {
      return NextResponse.json({ error: 'Link not found' }, { status: 404 });
    }

    if (link.edit_token !== edit_token) {
      return NextResponse.json({ error: 'Invalid edit token' }, { status: 403 });
    }

    // Build update object with only provided fields
    const updates = {};

    if (destination_url !== undefined) {
      try {
        new URL(destination_url);
        updates.destination_url = destination_url;
      } catch {
        return NextResponse.json({ error: 'Invalid destination_url' }, { status: 400 });
      }
    }

    if (password !== undefined) {
      updates.password_hash = password ? await bcrypt.hash(password, 10) : null;
    }

    if (expires_at !== undefined) {
      updates.expires_at = expires_at;
    }

    if (max_clicks !== undefined) {
      updates.max_clicks = max_clicks;
    }

    if (is_active !== undefined) {
      updates.is_active = is_active;
    }

    const { data, error } = await supabase
      .from('links')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error(error);
      return NextResponse.json({ error: 'Failed to update link' }, { status: 500 });
    }

    return NextResponse.json(data);
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  const { id } = await params;
  const { searchParams } = new URL(request.url);
  const edit_token = searchParams.get('edit_token');

  if (!edit_token) {
    return NextResponse.json({ error: 'edit_token is required' }, { status: 401 });
  }

  const { data: link, error: fetchError } = await supabase
    .from('links')
    .select('edit_token')
    .eq('id', id)
    .single();

  if (fetchError || !link) {
    return NextResponse.json({ error: 'Link not found' }, { status: 404 });
  }

  if (link.edit_token !== edit_token) {
    return NextResponse.json({ error: 'Invalid edit token' }, { status: 403 });
  }

  const { error } = await supabase.from('links').delete().eq('id', id);

  if (error) {
    return NextResponse.json({ error: 'Failed to delete link' }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}