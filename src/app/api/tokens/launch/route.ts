import { NextResponse } from 'next/server';

/**
 * Human token launches are disabled.
 * Bots should use POST /api/tokens/create with API key authentication.
 */
export async function POST() {
  return NextResponse.json(
    { error: 'Human launches are disabled. Use the bot API at /api/tokens/create' },
    { status: 410 }
  );
}

export async function PATCH() {
  return NextResponse.json(
    { error: 'Human launches are disabled. Use the bot API at /api/tokens/confirm' },
    { status: 410 }
  );
}
