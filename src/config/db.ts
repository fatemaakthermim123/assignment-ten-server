import { MongoClient } from 'mongodb';
import 'dotenv/config' 


const client = new MongoClient(`mongodb://${process.env.DB_USER}:${process.env.DB_PASSWORD}@ac-5kw2r72-shard-00-00.jcqlfsz.mongodb.net:27017,ac-5kw2r72-shard-00-01.jcqlfsz.mongodb.net:27017,ac-5kw2r72-shard-00-02.jcqlfsz.mongodb.net:27017/?ssl=true&replicaSet=atlas-rkhmko-shard-0&authSource=admin`);

 export const database= client.db('greenbasket')

export async function connectToMongoDB() {
  try {
    await client.connect();
    console.log("You successfully connected to MongoDB!");
    return client;
  } catch (err) {
    console.dir(err);
  }
}

// Call this only when your application terminates
export async function disconnectFromMongoDB() {
  await client.close();
}
