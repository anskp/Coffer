/**
 * @file routes/fireblocks/users.js
 * @description Fireblocks v2 compatible Users endpoints.
 */

import express from 'express';
import { prisma } from '../../db.js';
import { transformUser } from '../../dtos/fireblocksTransformers.js';

export const usersRouter = express.Router();

/**
 * GET /v1/users
 */
usersRouter.get(['/users', '/v1/users'], async (req, res, next) => {
  try {
    const users = await prisma.user.findMany({
      where: { tenantId: req.tenantId },
    });
    res.json(users.map(transformUser));
  } catch (err) {
    next(err);
  }
});

/**
 * POST /v1/users
 */
usersRouter.post(['/users', '/v1/users'], async (req, res, next) => {
  try {
    const { email, role = 'OPERATOR' } = req.body;
    const user = await prisma.user.create({
      data: {
        tenantId: req.tenantId,
        email,
        role,
        passwordHash: 'argon2id_mock_hash',
      },
    });
    res.status(201).json(transformUser(user));
  } catch (err) {
    next(err);
  }
});

/**
 * GET /v1/users/:userId
 */
usersRouter.get(['/users/:userId', '/v1/users/:userId'], async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.params.userId },
    });
    if (!user) return res.status(404).json({ message: 'User not found', code: 40406 });
    res.json(transformUser(user));
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /v1/users/:userId
 */
usersRouter.delete(['/users/:userId', '/v1/users/:userId'], async (req, res, next) => {
  try {
    await prisma.user.delete({ where: { id: req.params.userId } });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

