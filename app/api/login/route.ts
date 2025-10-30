import { NextResponse } from 'next/server';
import clientPromise from '@/lib/mongodb';
import { withErrorHandler, withRateLimit } from '@/lib/api-middleware';
import { sanitizeInput, validateUsername } from '@/lib/security';

export const POST = withErrorHandler(withRateLimit(10, 60000)(async (request: Request) => {
  const { userId, username } = await request.json();
  
  // Validate userId format (10 digits)
  if (!userId || !/^\d{10}$/.test(userId)) {
    return NextResponse.json(
      { error: 'Invalid user ID format. Must be 10 digits.' }, 
      { status: 400 }
    );
  }
  
  // Sanitize and validate username
  const sanitizedUsername = sanitizeInput(username);
  if (!sanitizedUsername || !validateUsername(sanitizedUsername)) {
    return NextResponse.json(
      { error: 'Invalid username format. Must be 3-20 characters, alphanumeric, underscore, or hyphen.' }, 
      { status: 400 }
    );
  }
  
  const client = await clientPromise;
  const db = client.db('cyberforum');
  
  // Check if userId already exists
  const existingUser = await db.collection('users').findOne({ userId });
  
  if (existingUser) {
    // Update username and lastLogin for existing user
    await db.collection('users').updateOne(
      { userId },
      { $set: { username: sanitizedUsername, lastLogin: new Date() } }
    );
    return NextResponse.json({ userId, username: sanitizedUsername });
  } else {
    // Create new user
    await db.collection('users').insertOne({
      userId,
      username: sanitizedUsername,
      createdAt: new Date(),
      lastLogin: new Date()
    });
    return NextResponse.json({ userId, username: sanitizedUsername });
  }
}));
