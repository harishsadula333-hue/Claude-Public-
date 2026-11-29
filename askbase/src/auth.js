import crypto from 'node:crypto';
import { one, run, newId, now } from './db.js';
import { config } from './config.js';

const SESSION_DAYS = 30;
export const COOKIE = 'askbase_session';

export function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$${salt.toString('base64')}$${hash.toString('base64')}`;
}

export function verifyPassword(password, stored) {
  const [scheme, saltB64, hashB64] = String(stored).split('$');
  if (scheme !== 'scrypt') return false;
  const expected = Buffer.from(hashB64, 'base64');
  const actual = crypto.scryptSync(password, Buffer.from(saltB64, 'base64'), expected.length, { N: 16384, r: 8, p: 1 });
  return crypto.timingSafeEqual(expected, actual);
}

export function createSession(res, userId) {
  const token = crypto.randomBytes(32).toString('base64url');
  run('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)', token, userId, now() + SESSION_DAYS * 86400_000);
  res.cookie(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.secureCookies,
    maxAge: SESSION_DAYS * 86400_000,
    path: '/',
  });
}

export function destroySession(req, res) {
  const token = req.cookies?.[COOKIE];
  if (token) run('DELETE FROM sessions WHERE token = ?', token);
  res.clearCookie(COOKIE, { path: '/' });
}

export function currentUser(req) {
  const token = req.cookies?.[COOKIE];
  if (!token) return null;
  const row = one(
    `SELECT u.id, u.email, u.name FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ? AND s.expires_at > ?`,
    token,
    now(),
  );
  return row || null;
}

export function requireUser(req, res, next) {
  const user = currentUser(req);
  if (!user) return res.status(401).json({ error: 'Please sign in.' });
  req.user = user;
  next();
}

export function signup({ name, email, password }) {
  name = String(name || '').trim().slice(0, 80);
  email = String(email || '').trim().toLowerCase();
  password = String(password || '');
  if (!name) throw httpError(400, 'Please enter your name.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw httpError(400, 'Please enter a valid email address.');
  if (password.length < 8) throw httpError(400, 'Password must be at least 8 characters.');
  if (one('SELECT 1 FROM users WHERE email = ?', email)) throw httpError(409, 'An account with this email already exists.');
  const id = newId();
  run('INSERT INTO users (id, email, name, password_hash, created_at) VALUES (?, ?, ?, ?, ?)', id, email, name, hashPassword(password), now());
  return { id, email, name };
}

export function login({ email, password }) {
  email = String(email || '').trim().toLowerCase();
  const row = one('SELECT * FROM users WHERE email = ?', email);
  if (!row || !verifyPassword(String(password || ''), row.password_hash)) throw httpError(401, 'Incorrect email or password.');
  return { id: row.id, email: row.email, name: row.name };
}

export function httpError(status, message) {
  const e = new Error(message);
  e.status = status;
  return e;
}

// Clean up expired sessions periodically.
setInterval(() => run('DELETE FROM sessions WHERE expires_at < ?', now()), 3600_000).unref();
