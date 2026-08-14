import { NextResponse } from 'next/server';
import QRCode from 'qrcode';
import supabase from '@/lib/supabase';

export async function GET(request, { params }) {
  const { id } = await params;

  // Confirm the link actually exists before generating a QR for it
  const { data: link, error } = await supabase
    .from('links')
    .select('id')
    .eq('id', id)
    .single();

  if (error || !link) {
    return new NextResponse('Link not found', { status: 404 });
  }

  const shortUrl = `${process.env.NEXT_PUBLIC_BASE_URL}/${id}`;

  try {
    // Generate QR code as a PNG buffer
    const qrBuffer = await QRCode.toBuffer(shortUrl, {
      type: 'png',
      width: 300,
      margin: 2,
    });

    return new NextResponse(qrBuffer, {
      headers: {
        'Content-Type': 'image/png',
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  } catch (err) {
    console.error(err);
    return new NextResponse('Failed to generate QR code', { status: 500 });
  }
}