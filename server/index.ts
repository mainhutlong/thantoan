import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';
import authRoutes from './routes/auth.js';
import userRoutes from './routes/users.js';
import roleRoutes from './routes/roles.js';
import jobDutiesRoutes from './routes/jobDuties.js';
import otherDutiesRoutes from './routes/otherDuties.js';
import nckhRoutes from './routes/nckh.js';
import { testDbConnection } from './db.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;
const ALLOWED_ORIGINS = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

// Middleware
app.use(
  cors({
    origin: ALLOWED_ORIGINS.length > 0 ? ALLOWED_ORIGINS : true,
    credentials: true,
  })
);
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Health Check
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    system: 'Hệ thống Quản lý Thanh toán Thù lao & Giờ giảng TDU',
    database: process.env.DB_NAME || 'tdu_thanhtoan_db',
    timestamp: new Date().toISOString(),
  });
});

// Mount Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/roles', roleRoutes);
app.use('/api/job-duties', jobDutiesRoutes);
app.use('/api/other-duties', otherDutiesRoutes);
app.use('/api/nckh', nckhRoutes);

// Phục vụ bản build Frontend tĩnh trên môi trường Production (1 cổng duy nhất)
const distDir = path.resolve(process.cwd(), 'dist');
if (process.env.NODE_ENV === 'production' && fs.existsSync(path.join(distDir, 'index.html'))) {
  app.use(express.static(distDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    return res.sendFile(path.join(distDir, 'index.html'));
  });
}

// Start server
app.listen(PORT, async () => {
  console.log('========================================================');
  console.log(`🚀 TDU Backend API Server đang chạy tại: http://localhost:${PORT}`);
  console.log('👉 SSO Endpoint: POST http://localhost:5000/api/auth/google-sso');
  console.log('👉 Users Endpoint: http://localhost:5000/api/users');
  console.log('👉 Roles Endpoint: http://localhost:5000/api/roles');
  console.log('👉 Job Duties Endpoint: http://localhost:5000/api/job-duties (Danh mục Mã CV dùng chung)');
  console.log('👉 Other Duties Endpoint: http://localhost:5000/api/other-duties (Dữ liệu Công tác khác)');
  console.log('👉 NCKH Endpoint: http://localhost:5000/api/nckh');
  console.log('========================================================');

  await testDbConnection();
});
