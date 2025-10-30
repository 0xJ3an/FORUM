import { NextResponse } from 'next/server';
import clientPromise from '@/lib/mongodb';
import { generateUserId } from '../../models/User';
import { withErrorHandler, validateRequest, withRateLimit } from '@/lib/api-middleware';
import { sanitizeInput, validateUsername } from '@/lib/security';

export const POST = withErrorHandler(withRateLimit(10, 60000)(async (request: Request) => {
  const { username } = await request.json();
  
  // Sanitize and validate input
  const sanitizedUsername = sanitizeInput(username);
  
  if (!sanitizedUsername || !validateUsername(sanitizedUsername)) {
    return NextResponse.json(
      { 
        error: 'Invalid username format',
        timestamp: new Date().toISOString()
      },
      { status: 400 }
    );
  }
  
  const client = await clientPromise;
  const db = client.db('cyberforum');
  
  const userId = generateUserId();
  
  await db.collection('users').insertOne({
    userId,
    username: sanitizedUsername,
    createdAt: new Date(),
    lastLogin: new Date()
  });

  return NextResponse.json({ userId, username: sanitizedUsername });
}));

export const GET = withErrorHandler(withRateLimit(100, 60000)(async (request: Request) => {
  const { searchParams } = new URL(request.url);
  const userId = searchParams.get('userId');
  
  if (!userId) {
    return NextResponse.json(
      { 
        error: 'User ID required',
        timestamp: new Date().toISOString()
      },
      { status: 400 }
    );
  }

  const client = await clientPromise;
  const db = client.db('cyberforum');
  
  const user = await db.collection('users').findOne({ userId });
  
  if (!user) {
    return NextResponse.json(
      { 
        error: 'User not found',
        timestamp: new Date().toISOString()
      },
      { status: 404 }
    );
  }

  return NextResponse.json(user);
}));