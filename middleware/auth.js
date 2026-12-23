const jwt = require('jsonwebtoken');
const { get, asyncRoute } = require('../lib/sqlite');

module.exports = asyncRoute(async (req, res, next) => {
  const bearer = /^Bearer +([^\s]+)$/i.exec(req.headers.authorization || '');
  if (!bearer) return res.status(401).json({ error: 'No token provided' });
  const invalid = () => res.status(403).json({ error:'Invalid or expired token' });

  let claims;
  try {
    claims = jwt.verify(bearer[1], process.env.JWT_SECRET, { algorithms:['HS256'] });
  } catch {
    return invalid();
  }
  // A missing identity must never fall through to the anonymous attempt path.
  if (!Number.isSafeInteger(claims?.userId) || claims.userId < 1 ||
      typeof claims.username !== 'string' || !Number.isFinite(claims.exp)) return invalid();
  const account = await get('SELECT id FROM users WHERE id = ? AND username = ?', claims.userId, claims.username);
  if (!account) return invalid();
  req.userId = account.id;
  req.username = claims.username;
  next();
});
