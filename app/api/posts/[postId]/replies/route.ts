import { NextResponse } from 'next/server';
import clientPromise from '@/lib/mongodb';
import { ObjectId } from 'mongodb';
import { withErrorHandler, validateRequest, withRateLimit } from '@/lib/api-middleware';
import { sanitizeInput } from '@/lib/security';

export const POST = withErrorHandler(withRateLimit(10, 60000)(async (
  request: Request,
  { params }: { params: Promise<{ postId: string }> }
) => {
  const resolvedParams = await params;
  const { content, authorId, username } = await request.json();
  
  if (!content || !authorId || !username) {
    return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
  }

  const client = await clientPromise;
  const db = client.db('cyberforum');
  
  const sanitizedContent = sanitizeInput(content);
  const sanitizedUsername = sanitizeInput(username);
  
  const reply = {
    _id: new ObjectId(),
    content: sanitizedContent,
    authorId,
    username: sanitizedUsername,
    createdAt: new Date()
  };

  await db.collection('posts').updateOne(
    { _id: new ObjectId(resolvedParams.postId) },
    { $push: { replies: reply } as any }
  );
  
  return NextResponse.json(reply);
}));