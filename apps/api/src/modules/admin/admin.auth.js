import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { randomBytes } from 'node:crypto';
import { env } from '../../config/env.js';
import { AppError } from '../../errors/app-error.js';
import { hashToken } from '../auth/auth.service.js';
import { AdminModel, AdminSessionModel } from './admin.model.js';

const cookie = 'eventora_admin_refresh';
const options = {
  httpOnly: true,
  secure: env.COOKIE_SECURE,
  sameSite: 'strict',
  path: '/api/v1/admin',
};
function token(admin, session) {
  return jwt.sign({ sid: session.id }, env.JWT_SECRET, {
    subject: admin.id,
    audience: 'eventora-admin',
    issuer: 'eventora',
    algorithm: 'HS256',
    expiresIn: '10m',
  });
}
function result(admin, session) {
  return {
    accessToken: token(admin, session),
    admin: { _id: admin.id, name: admin.name, email: admin.email, role: admin.role },
  };
}
export async function adminLogin(input, res) {
  const admin = await AdminModel.findOne({ email: input.email }).select('+passwordHash');
  const valid = await bcrypt.compare(
    input.password,
    admin?.passwordHash || '$2b$12$Yb9SwJ4xAUoB7Ol6gK7r4eJq8W8zAJD1Vz8Qf9TuxWKZ9bXgS7rWq',
  );
  if (!admin?.active || !valid)
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect');
  const secret = randomBytes(48).toString('hex');
  const session = await AdminSessionModel.create({
    adminId: admin.id,
    tokenHash: hashToken(secret),
    expiresAt: new Date(Date.now() + 8 * 3600000),
  });
  res.cookie(cookie, secret, { ...options, maxAge: 8 * 3600000 });
  return result(admin, session);
}
export async function adminRefresh(req, res) {
  const secret = req.cookies?.[cookie];
  if (typeof secret !== 'string' || !/^[a-f0-9]{96}$/.test(secret))
    throw new AppError(401, 'SESSION_EXPIRED', 'Sign in to platform administration');
  const hash = hashToken(secret),
    next = randomBytes(48).toString('hex');
  const session = await AdminSessionModel.findOneAndUpdate(
    { tokenHash: hash, revokedAt: null, expiresAt: { $gt: new Date() } },
    {
      $set: { tokenHash: hashToken(next) },
      $push: { previousHashes: { $each: [hash], $slice: -100 } },
    },
    { returnDocument: 'after' },
  );
  if (!session) {
    await AdminSessionModel.updateOne(
      { previousHashes: hash },
      { $set: { revokedAt: new Date() } },
    );
    res.clearCookie(cookie, options);
    throw new AppError(401, 'SESSION_EXPIRED', 'Sign in to platform administration');
  }
  const admin = await AdminModel.findOne({ _id: session.adminId, active: true });
  if (!admin) throw new AppError(401, 'SESSION_EXPIRED', 'Administrator access has been revoked');
  res.cookie(cookie, next, { ...options, maxAge: Math.max(0, session.expiresAt - Date.now()) });
  return result(admin, session);
}
export async function adminLogout(req, res) {
  const secret = req.cookies?.[cookie];
  if (typeof secret === 'string')
    await AdminSessionModel.updateOne(
      { $or: [{ tokenHash: hashToken(secret) }, { previousHashes: hashToken(secret) }] },
      { $set: { revokedAt: new Date() } },
    );
  res.clearCookie(cookie, options);
}
export async function authenticateAdmin(req, _res, next) {
  try {
    const header = req.get('authorization');
    if (!header?.startsWith('Bearer ')) throw new Error();
    const payload = jwt.verify(header.slice(7), env.JWT_SECRET, {
      audience: 'eventora-admin',
      issuer: 'eventora',
      algorithms: ['HS256'],
    });
    if (
      typeof payload !== 'object' ||
      !/^[a-f0-9]{24}$/.test(payload.sub) ||
      !/^[a-f0-9]{24}$/.test(payload.sid)
    )
      throw new Error();
    const session = await AdminSessionModel.exists({
      _id: payload.sid,
      adminId: payload.sub,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    });
    const admin = session && (await AdminModel.findOne({ _id: payload.sub, active: true }));
    if (!admin) throw new Error();
    req.admin = admin;
  } catch {
    throw new AppError(401, 'ADMIN_UNAUTHENTICATED', 'Sign in to platform administration');
  }
  next();
}
export function requireAdminRole(...roles) {
  return (req, _res, next) => {
    if (!req.admin || !roles.includes(req.admin.role))
      throw new AppError(
        403,
        'ADMIN_FORBIDDEN',
        'Your administrator role cannot perform this action',
      );
    next();
  };
}
