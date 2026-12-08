// Local demo: runs the API on a temporary in-memory MongoDB, so no database setup is needed.
// All data is lost when the process stops.
import { MongoMemoryServer } from 'mongodb-memory-server';

const mongod = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
process.env.MONGODB_URI = mongod.getUri('event-platform');
process.env.JWT_SECRET ||= 'local-demo-secret-not-for-production';

await import('./index.js');
