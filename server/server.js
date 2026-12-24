import http from 'http';
import { Server as SocketIOServer } from 'socket.io';
import jwt from 'jsonwebtoken';
import { createApp } from './src/app.js';
import { connectDB } from './src/config/db.js';
import { env } from './src/config/env.js';
import { User } from './src/models/index.js';
import { setSocketIO } from './src/services/socketService.js';

const start = async () => {
  await connectDB();

  const app = createApp();
  const server = http.createServer(app);

  const io = new SocketIOServer(server, {
    cors: {
      origin: [env.clientUrl, 'http://localhost:5173', 'http://127.0.0.1:5173'],
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error('Unauthorized'));
      const decoded = jwt.verify(token, env.jwtSecret);
      const user = await User.findById(decoded.sub);
      if (!user || user.status !== 'ACTIVE') return next(new Error('Unauthorized'));
      socket.user = user;
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    const user = socket.user;
    socket.join(`user:${String(user._id)}`);
    socket.join(`role:${user.role}`);
    if (user.franchiseeId) {
      socket.join(`franchise:${String(user.franchiseeId)}`);
    }
  });

  setSocketIO(io);

  server.listen(env.port, () => {
    console.log(`[SERVER] FranchiseFlow ERP API running on http://localhost:${env.port}`);
  });
};

start().catch((err) => {
  console.error('[FATAL] Failed to start server:', err);
  process.exit(1);
});
