import { NextResponse } from 'next/server';
import clientPromise from '@/lib/mongodb';
import { ObjectId } from 'mongodb';
import { withErrorHandler, validateRequest, withRateLimit, ApiError } from '@/lib/api-middleware';
import { sanitizeInput, escapeHtml } from '@/lib/security';

export const GET = withRateLimit(100, 60000)(
  withErrorHandler(async () => {
    const client = await clientPromise;
    const db = client.db('cyberforum');
    
    const posts = await db.collection('posts')
      .find({})
      .sort({ createdAt: -1 })
      .limit(50)
      .toArray();
    
    // Convert ObjectId to string for proper JSON serialization
    const serializedPosts = posts.map(post => ({
      ...post,
      _id: post._id.toString(),
      createdAt: post.createdAt.toISOString()
    }));
    
    return NextResponse.json(serializedPosts);
  })
);

export const POST = withRateLimit(10, 60000)(
  withErrorHandler(
    validateRequest(['title', 'content', 'authorId', 'username'])(
      async (request: Request) => {
        const { title, content, authorId, username } = await request.json();

        // Sanitize inputs
        const sanitizedTitle = sanitizeInput(title);
        const sanitizedContent = sanitizeInput(content);
        const sanitizedUsername = sanitizeInput(username);

        // Validate input lengths
        if (sanitizedTitle.length > 100) {
          throw new ApiError('Title too long (max 100 characters)', 400, 'VALIDATION_ERROR');
        }

        if (sanitizedContent.length > 5000) {
          throw new ApiError('Content too long (max 5000 characters)', 400, 'VALIDATION_ERROR');
        }

        // Validate username format
        if (!/^[a-zA-Z0-9_-]{3,20}$/.test(sanitizedUsername)) {
          throw new ApiError('Invalid username format', 400, 'VALIDATION_ERROR');
        }

        const client = await clientPromise;
        const db = client.db('cyberforum');
        
        const post = {
          title: sanitizedTitle,
          content: sanitizedContent,
          authorId,
          username: sanitizedUsername,
          createdAt: new Date(),
          replies: []
        };

        const result = await db.collection('posts').insertOne(post);
        
        // Return the created post with serialized ID
        return NextResponse.json({
          ...post,
          _id: result.insertedId.toString(),
          createdAt: post.createdAt.toISOString()
        });
      }
    )
  )
);