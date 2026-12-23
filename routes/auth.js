const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { get, run, asyncRoute } = require('../lib/sqlite');
const router = express.Router();

function credentials(req, res, next) {
  const { username, password } = req.body || {};
  if (typeof username !== 'string' || !username.trim() || username.includes('\0') ||
      typeof password !== 'string' || !password) {
    return res.status(400).json({ error: 'Username and password required' });
  }
  next();
}

router.post('/register', credentials, asyncRoute(async (req, res) => {
  const { username, password } = req.body;
  // Existing users retain the original login behavior. New passwords must
  // fit the hash input and new usernames must fit in a Bearer header.
  if (Buffer.byteLength(username) > 256) {
    return res.status(400).json({ error: 'Choose a shorter username (up to 256 bytes).' });
  }
  if (bcrypt.truncates(password)) {
    return res.status(400).json({ error: 'Choose a shorter password (up to 72 bytes).' });
  }
  const hash = await bcrypt.hash(password, 10);
  try {
    await run('INSERT INTO users (username, password) VALUES (?, ?)', username, hash);
  } catch (err) {
    if (err.code === 'SQLITE_CONSTRAINT' && err.message.includes('UNIQUE constraint failed: users.username')) {
      return res.status(409).json({ error: 'Username already taken' });
    }
    throw err;
  }
  res.status(201).json({ message: 'User registered successfully' });
}));

router.post('/login', credentials, asyncRoute(async (req, res) => {
  const { username, password } = req.body;
  const user = await get('SELECT id, username, password FROM users WHERE username = ?', username);
  if (!user || !(await bcrypt.compare(password, user.password))) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }
  const token = jwt.sign(
    { userId:user.id, username:user.username },
    process.env.JWT_SECRET,
    { expiresIn:'7d' }
  );
  res.json({ token, username:user.username });
}));

module.exports = router;
