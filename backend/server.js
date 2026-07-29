if (process.env.NODE_ENV !== 'production') {
  require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
}

const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const jwt = require('jsonwebtoken');
const path = require('path');
const { initDb } = require('./db');

const app = express();
const PORT = process.env.PORT || 3001;
const COOKIE_NAME = 'cit_auth';

// In dev, Vite proxy handles CORS; in production everything is same-origin
if (process.env.NODE_ENV !== 'production') {
  app.use(cors({ origin: 'http://localhost:5173', credentials: true }));
}

app.use(express.json());
app.use(cookieParser());

function requireAuth(req, res, next) {
  const token = req.cookies[COOKIE_NAME];
  if (!token) return res.status(401).json({ error: 'Unauthorized' });
  try {
    jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Unauthorized' });
  }
}

initDb()
  .then(() => {
    // Auth routes are public
    app.use('/api/auth', require('./routes/auth'));

    // All other /api/* routes require a valid session
    app.use('/api', requireAuth);
    app.use('/api/faculty', require('./routes/faculty'));
    app.use('/api/events', require('./routes/events'));
    app.use('/api/check-conflict', require('./routes/conflict'));
    app.use('/api/class-schedule', require('./routes/classSchedule'));
    app.use('/api/groups', require('./routes/groups'));
    app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

    // Serve React app in production
    if (process.env.NODE_ENV === 'production') {
      const distPath = path.join(__dirname, '../frontend/dist');
      app.use(express.static(distPath));
      app.get('*', (_req, res) => res.sendFile(path.join(distPath, 'index.html')));
    }

    app.listen(PORT, () => {
      console.log(`CIT-U IE Scheduler running at http://localhost:${PORT}`);
    });
  })
  .catch(err => {
    console.error('Failed to initialize database:', err);
    process.exit(1);
  });
