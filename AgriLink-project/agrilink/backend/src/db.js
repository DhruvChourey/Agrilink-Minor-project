import mongoose from 'mongoose'

export const DB_NAME = 'agrilink_db'

export async function connectDb(uri) {
  // dbName wins over whatever database the connection string names
  await mongoose.connect(uri, { dbName: DB_NAME, serverSelectionTimeoutMS: 10000 })
}

export const disconnectDb = () => mongoose.disconnect()

export async function isDbUp() {
  if (mongoose.connection.readyState !== 1) return false
  try {
    await mongoose.connection.db.admin().command({ ping: 1 })
    return true
  } catch {
    return false
  }
}
