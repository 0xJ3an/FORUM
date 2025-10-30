import { MongoClient, MongoClientOptions, ReadPreferenceMode, W } from 'mongodb';

if (!process.env.MONGODB_URI) {
  throw new Error('Please add your Mongo URI to .env.local')
}

const uri = process.env.MONGODB_URI;

// Production-optimized MongoDB options
const options = {
  maxPoolSize: 10,
  minPoolSize: 2,
  maxIdleTimeMS: 10000,
  serverSelectionTimeoutMS: 5000,
  socketTimeoutMS: 45000,
  connectTimeoutMS: 10000,
  retryWrites: true,
  w: 'majority' as W,
  readPreference: 'primaryPreferred' as ReadPreferenceMode,
  ssl: process.env.NODE_ENV === 'production',
  tlsAllowInvalidCertificates: process.env.NODE_ENV !== 'production',
};

let client;
let clientPromise: Promise<MongoClient>;

// Enhanced connection with error handling and retry logic
async function connectWithRetry(): Promise<MongoClient> {
  const maxRetries = 3;
  let retries = 0;
  
  while (retries < maxRetries) {
    try {
      const newClient = new MongoClient(uri, options);
      await newClient.connect();
      console.log('MongoDB connected successfully');
      return newClient;
    } catch (error) {
      retries++;
      console.error(`MongoDB connection attempt ${retries} failed:`, error);
      if (retries === maxRetries) {
        throw new Error(`Failed to connect to MongoDB after ${maxRetries} attempts`);
      }
      // Wait before retrying (exponential backoff)
      await new Promise(resolve => setTimeout(resolve, Math.pow(2, retries) * 1000));
    }
  }
  
  throw new Error('Should not reach here');
}

if (process.env.NODE_ENV === 'development') {
  // Development: Use global variable to preserve connection across hot reloads
  let globalWithMongo = global as typeof globalThis & {
    _mongoClientPromise?: Promise<MongoClient>
  }

  if (!globalWithMongo._mongoClientPromise) {
    globalWithMongo._mongoClientPromise = connectWithRetry();
  }
  clientPromise = globalWithMongo._mongoClientPromise;
} else {
  // Production: Create new connection
  clientPromise = connectWithRetry();
}

// Graceful shutdown handling
process.on('SIGINT', async () => {
  try {
    const client = await clientPromise;
    await client.close();
    console.log('MongoDB connection closed gracefully');
    process.exit(0);
  } catch (error) {
    console.error('Error closing MongoDB connection:', error);
    process.exit(1);
  }
});

export default clientPromise;