/**
 * @file db.js
 * @description Prisma Client singleton with BigInt JSON serialization support.
 */

import { PrismaClient } from '@prisma/client';

// Prevent BigInt serialization TypeError in JSON.stringify()
if (!BigInt.prototype.toJSON) {
  BigInt.prototype.toJSON = function () {
    return this.toString();
  };
}

export const prisma = new PrismaClient({
  log: process.env.NODE_ENV === 'test' ? [] : ['warn', 'error'],
});

