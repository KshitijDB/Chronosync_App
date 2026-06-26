import express from 'express';
import session from 'express-session';
import cors from 'cors';
import fs from 'fs/promises';
import path from 'path';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const PORT = 3000;
const dbPath = path.resolve(process.cwd(), 'db.json');

async function readDb() {
  try {
    const data = await fs.readFile(dbPath, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    console.error('Error reading DB:', error);
    return { users: [], tasks: [] };
  }
}

async function writeDb(data) {
  try {
    const tempPath = `${dbPath}.tmp`;
    await fs.writeFile(tempPath, JSON.stringify(data, null, 2), 'utf8');
    await fs.rename(tempPath, dbPath);
  } catch (error) {
    console.error('Error writing DB:', error);
  }
}

const clearanceValues = {
  'LEVEL_1': 1,
  'LEVEL_2': 2,
  'LEVEL_3': 3
};

function hasSufficientClearance(userClearance, requiredClearance) {
  const userVal = clearanceValues[userClearance] || 0;
  const reqVal = clearanceValues[requiredClearance] || 0;
  return userVal >= reqVal;
}

async function startServer() {
  const app = express();

  app.use(cors({
    origin: (origin, callback) => {
      callback(null, true);
    },
    credentials: true
  }));

  app.use(express.json());

  app.use(session({
    secret: process.env.SESSION_SECRET || 'chronosync-temporal-nexus-super-secret-key-987',
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: false,
      maxAge: 24 * 60 * 60 * 1000
    }
  }));

  const clearanceGuard = async (req, res, next) => {
    if (!req.session || !req.session.user) {
      return res.status(401).json({ error: 'Unauthorized: No active session found' });
    }

    const userClearance = req.session.user.clearance;

    if (req.method === 'POST') {
      const { clearanceRequired } = req.body;
      if (!clearanceRequired) {
        return res.status(400).json({ error: 'clearanceRequired attribute is required' });
      }
      if (!hasSufficientClearance(userClearance, clearanceRequired)) {
        return res.status(403).json({ error: 'Forbidden: Your clearance is insufficient for this task' });
      }
    } else if (req.method === 'DELETE') {
      const { id } = req.params;
      const db = await readDb();
      const task = db.tasks.find((t) => t.id === id);
      if (!task) {
        return res.status(404).json({ error: 'Task not found' });
      }
      if (!hasSufficientClearance(userClearance, task.clearanceRequired)) {
        return res.status(403).json({ error: 'Forbidden: Your clearance is insufficient to delete this task' });
      }
    }

    next();
  };


  app.get('/api/auth/me', (req, res) => {
    if (req.session && req.session.user) {
      return res.status(200).json({ user: req.session.user });
    }
    return res.status(401).json({ error: 'No active session' });
  });

  app.post('/api/auth/login', async (req, res) => {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }

    const db = await readDb();
    const user = db.users.find((u) => u.username === username && u.password === password);

    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    req.session.user = {
      username: user.username,
      clearance: user.clearance
    };

    return res.status(200).json({ user: req.session.user });
  });

  app.post('/api/auth/logout', (req, res) => {
    req.session.destroy((err) => {
      if (err) {
        return res.status(500).json({ error: 'Failed to destroy session' });
      }
      res.clearCookie('connect.sid');
      return res.status(200).json({ message: 'Logged out successfully' });
    });
  });

  app.get('/api/nexus/tasks', async (req, res) => {
    const db = await readDb();
    const now = Date.now();

    const activeTasks = db.tasks.filter((task) => task.expirationTimestamp >= now);
    const expiredTasksCount = db.tasks.length - activeTasks.length;

    if (expiredTasksCount > 0) {
      db.tasks = activeTasks;
      await writeDb(db);
      console.log(`Auto-cleaned ${expiredTasksCount} expired tasks from db.json`);
    }

    return res.status(200).json({ tasks: activeTasks });
  });

  app.post('/api/nexus/tasks', clearanceGuard, async (req, res) => {
    const { description, clearanceRequired } = req.body;
    if (!description || !clearanceRequired) {
      return res.status(400).json({ error: 'Description and clearanceRequired are required' });
    }

    const db = await readDb();
    const newTask = {
      id: `task_${Date.now()}`,
      description,
      clearanceRequired,
      expirationTimestamp: Date.now() + 10 * 60 * 1000
    };

    db.tasks.push(newTask);
    await writeDb(db);

    return res.status(201).json({ task: newTask });
  });

  app.delete('/api/nexus/tasks/:id', clearanceGuard, async (req, res) => {
    const { id } = req.params;
    const db = await readDb();

    const initialLength = db.tasks.length;
    db.tasks = db.tasks.filter((task) => task.id !== id);

    if (db.tasks.length === initialLength) {
      return res.status(404).json({ error: 'Task not found' });
    }

    await writeDb(db);
    return res.status(200).json({ message: 'Task deleted successfully' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ChronoSync Backend (Express + Vite) running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
});
