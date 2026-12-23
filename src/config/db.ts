import { MongoClient } from 'mongodb';
import 'dotenv/config'

declare global {
  var __mongoClient: MongoClient | undefined;
  var __mongoClientConnection: Promise<MongoClient | undefined> | undefined;
}

const uri = `mongodb://${process.env.DB_USER}:${process.env.DB_PASSWORD}@ac-5kw2r72-shard-00-00.jcqlfsz.mongodb.net:27017,ac-5kw2r72-shard-00-01.jcqlfsz.mongodb.net:27017,ac-5kw2r72-shard-00-02.jcqlfsz.mongodb.net:27017/?ssl=true&replicaSet=atlas-rkhmko-shard-0&authSource=admin`;

function getClient(): MongoClient {
  if (!globalThis.__mongoClient) {
    globalThis.__mongoClient = new MongoClient(uri);
  }
  return globalThis.__mongoClient;
}

export const database = getClient().db('greenbasket')

export async function connectToMongoDB() {
  if (!globalThis.__mongoClientConnection) {
    globalThis.__mongoClientConnection = getClient()
      .connect()
      .then((client) => {
        console.log("You successfully connected to MongoDB!");
        return client;
      })
      .catch((err) => {
        globalThis.__mongoClientConnection = undefined;
        console.dir(err);
        return undefined;
      });
  }
  return globalThis.__mongoClientConnection;
}

export async function disconnectFromMongoDB() {
  // The shared client on globalThis is intentionally never closed.
}
