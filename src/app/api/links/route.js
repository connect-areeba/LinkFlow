import { NextResponse } from 'next/server';
import { nanoid } from 'nanoid';
import bcrypt from 'bcryptjs';
import supabase from '@/lib/supabase';

export async function POST(request) {
  try {
    const body = await request.json();
    const {
      destination_url,
      custom_alias,
      password,
      expires_at,
      max_clicks,
    } = body;

    // Basic validation
    if (!destination_url) {
      return NextResponse.json(
        { error: 'destination_url is required' },
        { status: 400 }
      );
    }

    try {
      new URL(destination_url);
    } catch {
      return NextResponse.json(
        { error: 'destination_url must be a valid URL' },
        { status: 400 }
      );
    }

    // Use custom alias if provided, else generate one
    const id = custom_alias || nanoid(6);

    // Check if alias/id already exists
    const { data: existing } = await supabase
      .from('links')
      .select('id')
      .eq('id', id)
      .single();

    if (existing) {
      return NextResponse.json(
        { error: 'This alias is already taken' },
        { status: 409 }
      );
    }

    // Hash password if provided
    let password_hash = null;
    if (password) {
      password_hash = await bcrypt.hash(password, 10);
    }

    // Generate a secret edit token (used later to edit/delete without login)
    const edit_token = nanoid(24);

    const { data, error } = await supabase
      .from('links')
      .insert({
        id,
        destination_url,
        edit_token,
        password_hash,
        expires_at: expires_at || null,
        max_clicks: max_clicks || null,
      })
      .select()
      .single();

    if (error) {
      console.error(error);
      return NextResponse.json(
        { error: 'Failed to create link' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      short_url: `${process.env.NEXT_PUBLIC_BASE_URL}/${id}`,
      id: data.id,
      edit_token: data.edit_token, // show this ONCE — user must save it to edit later
      expires_at: data.expires_at,
      max_clicks: data.max_clicks,
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}