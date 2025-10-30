import { NextResponse } from 'next/server';
import clientPromise from '@/lib/mongodb';
import { withErrorHandler } from '@/lib/api-middleware';

export const GET = withErrorHandler(async () => {
  const healthcheck = {
    timestamp: new Date().toISOString(),
    status: 'healthy',
    services: {
      database: 'unknown',
      memory: 'unknown',
      uptime: 'unknown'
    }
  };

  try {
    // Check database connection
    const client = await clientPromise;
    await client.db('admin').command({ ping: 1 });
    healthcheck.services.database = 'healthy';
  } catch (error) {
    healthcheck.services.database = 'unhealthy';
    healthcheck.status = 'unhealthy';
  }

  // Check memory usage
  const memoryUsage = process.memoryUsage();
  const memoryMB = Math.round(memoryUsage.heapUsed / 1024 / 1024);
  healthcheck.services.memory = memoryMB < 500 ? 'healthy' : 'warning';

  // Check uptime
  const uptime = Math.floor(process.uptime());
  healthcheck.services.uptime = uptime > 0 ? 'healthy' : 'unhealthy';

  const statusCode = healthcheck.status === 'healthy' ? 200 : 503;
  
  return NextResponse.json(healthcheck, { status: statusCode });
});