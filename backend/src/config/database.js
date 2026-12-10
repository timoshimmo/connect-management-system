const mongoose = require('mongoose');
const env = require('./env');
const logger = require('../utils/logger');

async function connectDatabase() {
  mongoose.set('strictQuery', true);
  // Each serverless function instance gets its own connection pool, and a
  // deploy kills every warm instance at once — a traffic burst right after
  // can cold-start several instances in parallel, each opening up to the
  // driver's default 100-connection pool. That easily exceeds a shared/free
  // Atlas tier's connection limit, which surfaces as intermittent
  // MongooseServerSelectionError / buffering-timeout failures across
  // unrelated routes. A small per-instance pool keeps that burst well under
  // the cluster's limit.
  await mongoose.connect(env.mongodbUri, { maxPoolSize: 10 });
  logger.info('MongoDB connected');
}

module.exports = { connectDatabase };
