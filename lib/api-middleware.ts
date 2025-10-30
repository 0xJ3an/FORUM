import { NextRequest, NextResponse } from 'next/server';

export interface ApiError extends Error {
  statusCode?: number;
  code?: string;
}

export class ApiError extends Error {
  constructor(message: string, statusCode: number = 500, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

export function withErrorHandler(handler: Function) {
  return async (request: NextRequest, context?: any) => {
    try {
      return await handler(request, context);
    } catch (error) {
      console.error('API Error:', error);
      
      // Handle known API errors
      if (error instanceof ApiError) {
        return NextResponse.json(
          { 
            error: error.message,
            code: error.code,
            timestamp: new Date().toISOString()
          },
          { status: error.statusCode }
        );
      }
      
      // Handle MongoDB errors
      if (error && typeof error === 'object' && 'name' in error && error.name === 'MongoServerError') {
        const mongoError = error as any;
        if (mongoError.code === 11000) {
          return NextResponse.json(
            { 
              error: 'Resource already exists',
              code: 'DUPLICATE_KEY',
              timestamp: new Date().toISOString()
            },
            { status: 409 }
          );
        }
      }
      
      // Handle validation errors
      if (error && typeof error === 'object' && 'name' in error && error.name === 'ValidationError') {
        return NextResponse.json(
          { 
            error: 'Validation failed',
            details: 'errors' in error ? error.errors : undefined,
            timestamp: new Date().toISOString()
          },
          { status: 400 }
        );
      }
      
      // Handle authentication errors
      if (error && typeof error === 'object' && 'name' in error && error.name === 'JsonWebTokenError') {
        return NextResponse.json(
          { 
            error: 'Invalid authentication token',
            code: 'INVALID_TOKEN',
            timestamp: new Date().toISOString()
          },
          { status: 401 }
        );
      }
      
      // Default error response
      const errorObj = error as any;
      const statusCode = errorObj.statusCode || 500;
      const message = process.env.NODE_ENV === 'production'
        ? 'Internal server error'
        : errorObj.message || 'Internal server error';
      
      return NextResponse.json(
        { 
          error: message,
          timestamp: new Date().toISOString()
        },
        { status: statusCode }
      );
    }
  };
}

export function validateRequest(requiredFields: string[]) {
  return (handler: Function) => {
    return async (request: NextRequest, context?: any) => {
      try {
        const body = await request.json();
        
        const missingFields = requiredFields.filter(field => !body[field]);
        
        if (missingFields.length > 0) {
          return NextResponse.json(
            { 
              error: 'Missing required fields',
              fields: missingFields,
              timestamp: new Date().toISOString()
            },
            { status: 400 }
          );
        }
        
        return await handler(request, context);
      } catch (error) {
        if (error instanceof SyntaxError) {
          return NextResponse.json(
            { 
              error: 'Invalid JSON in request body',
              timestamp: new Date().toISOString()
            },
            { status: 400 }
          );
        }
        throw error;
      }
    };
  };
}

export function withRateLimit(maxRequests: number = 100, windowMs: number = 60000) {
  const requests = new Map<string, number[]>();
  
  return (handler: Function) => {
    return async (request: NextRequest, context?: any) => {
      const ip = request.headers.get('x-forwarded-for') || 'unknown';
      const now = Date.now();
      const windowStart = now - windowMs;
      
      const userRequests = requests.get(ip) || [];
      const recentRequests = userRequests.filter(timestamp => timestamp > windowStart);
      
      if (recentRequests.length >= maxRequests) {
        return NextResponse.json(
          { 
            error: 'Too many requests',
            retryAfter: Math.ceil(windowMs / 1000),
            timestamp: new Date().toISOString()
          },
          { 
            status: 429,
            headers: {
              'Retry-After': Math.ceil(windowMs / 1000).toString()
            }
          }
        );
      }
      
      recentRequests.push(now);
      requests.set(ip, recentRequests);
      
      return await handler(request, context);
    };
  };
}