import mongoose from 'mongoose';
import { env } from '../config/env.js';
export async function connectDatabase() {
    // Filters are constructed from validated scalar values; never spread request objects into queries.
    await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
}
