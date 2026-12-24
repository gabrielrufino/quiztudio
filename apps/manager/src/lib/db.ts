import { Db, MongoClient } from 'mongodb'

/** Singleton MongoDB client and database for raw queries (aggregations, etc.) */
const url = process.env.DATABASE_URL || 'mongodb://127.0.0.1/quiztudio'
const dbName = url.split('/').pop() || 'quiztudio'

let cachedClient: MongoClient | null = null
let cachedDb: Db | null = null

export async function getDb(): Promise<Db> {
  if (cachedClient && cachedDb) return cachedDb

  const client = new MongoClient(url)
  await client.connect()
  cachedClient = client
  cachedDb = client.db(dbName)
  return cachedDb
}
