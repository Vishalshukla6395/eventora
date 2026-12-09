import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppError } from '../errors/app-error.js';
import { SessionModel } from '../modules/auth/session.model.js';
export async function authenticate(req, _res, next) {
    const header = req.get('authorization');
    if (!header?.startsWith('Bearer '))
        throw new AppError(401, 'UNAUTHENTICATED', 'Please sign in to continue');
    let payload;
    try {
        const result = jwt.verify(header.slice(7), env.JWT_SECRET, { algorithms: ['HS256'], audience: 'eventora-api', issuer: 'eventora' });
        if (typeof result === 'string')
            throw new Error();
        payload = result;
    }
    catch {
        throw new AppError(401, 'TOKEN_EXPIRED', 'Your session needs to be refreshed');
    }
    if (typeof payload.sub !== 'string' || typeof payload.sid !== 'string')
        throw new AppError(401, 'UNAUTHENTICATED', 'Invalid session');
    const active = await SessionModel.exists({ _id: payload.sid, organizationId: payload.sub, revokedAt: null, expiresAt: { $gt: new Date() } });
    if (!active)
        throw new AppError(401, 'SESSION_EXPIRED', 'Please sign in again');
    req.auth = { organizationId: payload.sub, sessionId: payload.sid };
    next();
}
export function tenant(req) { if (!req.auth)
    throw new AppError(401, 'UNAUTHENTICATED', 'Please sign in'); return req.auth.organizationId; }
