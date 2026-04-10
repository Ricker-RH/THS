import express from 'express';
import cors from 'cors';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { existsSync, mkdirSync } from 'fs';
import dotenv from 'dotenv';
import { LLMTool } from './tools/llmTool.js';

// 加载环境变量（使用 __dirname 确保找到 .env）
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
dotenv.config({ path: join(__dirname, '.env') });

const app = express();
const PORT = process.env.PORT || 3001;
const MOCK_MODE = process.env.MOCK_MODE !== 'false';
const llmTool = new LLMTool();
const localOrigins = ['http://localhost:5173', 'http://localhost:3000', 'http://127.0.0.1:5173'];
const envOrigins = (process.env.FRONTEND_ORIGIN || '')
  .split(',')
  .map(item => item.trim())
  .filter(Boolean);
const allowedOrigins = [...new Set([...localOrigins, ...envOrigins])];

// 中间件
app.use(cors({
  origin(origin, callback) {
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin)) return callback(null, true);
    if (origin.endsWith('.vercel.app')) return callback(null, true);
    return callback(new Error(`CORS blocked for origin: ${origin}`));
  },
  credentials: true,
}));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// 静态文件（uploads / public）
const staticDir = join(__dirname, '..', 'public');
if (!existsSync(staticDir)) mkdirSync(staticDir, { recursive: true });
app.use('/public', express.static(staticDir));

// 上传目录
const uploadDir = join(__dirname, '..', 'uploads');
if (!existsSync(uploadDir)) mkdirSync(uploadDir, { recursive: true });

// 确保 data 目录存在
const dataDir = join(__dirname, '..', 'data');
if (!existsSync(dataDir)) mkdirSync(dataDir, { recursive: true });

// ============ 路由 ============

// 健康检查
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    mock_mode: MOCK_MODE,
    provider: llmTool.provider || 'mock',
    model: llmTool.model || 'unknown',
    native_web_search: llmTool.supportsNativeWebSearch(),
    timestamp: new Date().toISOString(),
    version: '1.0.0-phase1',
  });
});

// 路由模块（按需加载）
import chatRouter from './routes/chat.js';
import newsRouter from './routes/news.js';
import documentsRouter from './routes/documents.js';
import reportsRouter from './routes/reports.js';
import researchRouter from './routes/research.js';
import sessionsRouter from './routes/sessions.js';
import feedbackRouter from './routes/feedback.js';

app.use('/api/chat', chatRouter);
app.use('/api/news', newsRouter);
app.use('/api/documents', documentsRouter);
app.use('/api/reports', reportsRouter);
app.use('/api/research', researchRouter);
app.use('/api/sessions', sessionsRouter);
app.use('/api/feedback', feedbackRouter);

// 404
app.use((req, res) => {
  res.status(404).json({ error: 'Not Found', path: req.path });
});

// 错误处理
app.use((err, req, res, next) => {
  console.error('[Error]', err.message);
  res.status(500).json({ error: err.message || 'Internal Server Error' });
});

app.listen(PORT, () => {
  console.log('');
  console.log('╔══════════════════════════════════════════╗');
  console.log('║    iFind 智能投研平台 · BFF 服务          ║');
  console.log('╠══════════════════════════════════════════╣');
  console.log(`║  🌐 http://localhost:${PORT}               `);
  console.log(`║  📦 Mock 模式: ${MOCK_MODE ? '✅ 开启' : '❌ 关闭'}      `);
  console.log(`║  🤖 Provider: ${llmTool.provider || 'mock'} / ${llmTool.model || 'unknown'}   `);
  console.log(`║  🔎 Web Search: ${llmTool.supportsNativeWebSearch() ? '✅ 原生' : '❌ 关闭'}     `);
  console.log(`║  🔧 前端端口: 5173 (Vite)                `);
  console.log('╚══════════════════════════════════════════╝');
  console.log('');
});

export default app;
