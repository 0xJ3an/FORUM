import { NextResponse } from 'next/server';
import clientPromise from '@/lib/mongodb';
import { withErrorHandler } from '@/lib/api-middleware';

export const GET = withErrorHandler(async () => {
  const dbHealth = {
    timestamp: new Date().toISOString(),
    database: 'unknown',
    collections: 0,
    documents: 0,
    responseTime: 0
  };

  const startTime = Date.now();

  try {
    const client = await clientPromise;
    const db = client.db('cyberforum');
    
    // Test basic operations
    await db.command({ ping: 1 });
    
    // Get collection stats
    const collections = await db.listCollections().toArray();
    dbHealth.collections = collections.length;
    
    // Count documents in posts collection
    const postCount = await db.collection('posts').countDocuments();
    dbHealth.documents = postCount;
    
    dbHealth.database = 'healthy';
    dbHealth.responseTime = Date.now() - startTime;
    
    return NextResponse.json(dbHealth, { status: 200 });
  } catch (error) {
    dbHealth.database = 'unhealthy';
    dbHealth.responseTime = Date.now() - startTime;
    
    return NextResponse.json(dbHealth, { status: 503 });
  }
});