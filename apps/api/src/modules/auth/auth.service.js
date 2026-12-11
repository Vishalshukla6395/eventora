import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { randomBytes, createHash } from 'node:crypto';
import { env } from '../../config/env.js';
import { AppError } from '../../errors/app-error.js';
import { SessionModel } from './session.model.js';
import { OrganizationModel } from '../organizations/organization.model.js';
export const hashToken = (token) => createHash('sha256').update(token).digest('hex');
const cookieOptions = {
  httpOnly: true,
  secure: env.COOKIE_SECURE,
  sameSite: env.COOKIE_SAME_SITE,
  path: '/api/v1/auth',
};
function writeRefresh(res, token) {
  res.cookie('eventora_refresh', token, { ...cookieOptions, maxAge: 30 * 86400000 });
}
function accessToken(organizationId, sessionId) {
  return jwt.sign({ sid: sessionId }, env.JWT_SECRET, {
    subject: organizationId,
    audience: 'eventora-api',
    issuer: 'eventora',
    expiresIn: '15m',
    algorithm: 'HS256',
  });
}
export async function createSession(organizationId, res) {
  const token = randomBytes(48).toString('hex');
  const session = await SessionModel.create({
    organizationId,
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + 30 * 86400000),
  });
  writeRefresh(res, token);
  return accessToken(organizationId, session.id);
}
export async function refreshSession(req, res) {
  const token = req.cookies?.eventora_refresh;
  if (typeof token !== 'string' || token.length !== 96)
    throw new AppError(401, 'SESSION_EXPIRED', 'Please sign in again');
  const tokenHash = hashToken(token);
  const nextToken = randomBytes(48).toString('hex');
  const session = await SessionModel.findOneAndUpdate(
    { tokenHash, revokedAt: null, expiresAt: { $gt: new Date() } },
    {
      $set: { tokenHash: hashToken(nextToken) },
      $push: { previousHashes: { $each: [tokenHash], $slice: -50 } },
    },
    { returnDocument: 'after' },
  );
  if (!session) {
    await SessionModel.updateOne(
      { previousHashes: tokenHash },
      { $set: { revokedAt: new Date() } },
    );
    res.clearCookie('eventora_refresh', cookieOptions);
    throw new AppError(401, 'SESSION_EXPIRED', 'Please sign in again');
  }
  const organization = await OrganizationModel.findById(session.organizationId).select('-__v');
  if (!organization || organization.status === 'suspended') {
    session.revokedAt = new Date();
    await session.save();
    res.clearCookie('eventora_refresh', cookieOptions);
    throw new AppError(
      403,
      'ORGANIZATION_SUSPENDED',
      'This workspace has been suspended. Contact platform support.',
    );
  }
  writeRefresh(res, nextToken);
  return {
    accessToken: accessToken(String(session.organizationId), session.id),
    organization,
  };
}
export async function checkPassword(email, password) {
  const org = await OrganizationModel.findOne({ email }).select('+passwordHash');
  const fallback = '$2b$12$Yb9SwJ4xAUoB7Ol6gK7r4eJq8W8zAJD1Vz8Qf9TuxWKZ9bXgS7rWq';
  const valid = await bcrypt.compare(password, org?.passwordHash || fallback);
  if (!org || !valid)
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect');
  if (org.status === 'suspended')
    throw new AppError(
      403,
      'ORGANIZATION_SUSPENDED',
      'This workspace has been suspended. Contact platform support.',
    );
  return org;
}
export async function revokeSession(req, res) {
  const token = req.cookies?.eventora_refresh;
  if (typeof token === 'string')
    await SessionModel.updateOne(
      { $or: [{ tokenHash: hashToken(token) }, { previousHashes: hashToken(token) }] },
      { $set: { revokedAt: new Date() } },
    );
  res.clearCookie('eventora_refresh', cookieOptions);
}
