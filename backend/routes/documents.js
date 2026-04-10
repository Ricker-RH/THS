// routes/documents.js — 文档解析 API
import { Router } from 'express';
import multer from 'multer';
import { v4 as uuidv4 } from 'uuid';
import { join } from 'path';
import { readFileSync, unlinkSync } from 'fs';
import { StructureTool } from '../tools/structureTool.js';

const router = Router();
const structureTool = new StructureTool();

// 配置 multer（文件上传）
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, join(process.cwd(), '..', 'uploads'));
  },
  filename: (req, file, cb) => {
    const ext = file.originalname.split('.').pop();
    cb(null, `${uuidv4()}.${ext}`);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 20 * 1024 * 1024 }, // 20MB
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/pdf') {
      cb(null, true);
    } else {
      cb(new Error('Only PDF files are supported'));
    }
  },
});

// POST /api/documents/parse — 文档解析（JSON：按股票代码）
router.post('/parse', async (req, res) => {
  try {
    const { code, type = 'code' } = req.body;
    if (!code) {
      return res.status(400).json({ error: 'code is required for JSON mode' });
    }
    const result = await structureTool.extractByCode(String(code));
    res.json(result);
  } catch (error) {
    console.error('[Documents/Parse] Error:', error);
    res.status(500).json({ error: error.message });
  }
});

// POST /api/documents/upload — PDF 上传解析
router.post('/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const buffer = readFileSync(req.file.path);
    const result = await structureTool.extractFromPDF(buffer);
    result.file = req.file.originalname;
    result.file_id = req.file.filename;

    // 清理上传文件
    try { unlinkSync(req.file.path); } catch {}

    res.json(result);
  } catch (error) {
    console.error('[Documents/Upload] Error:', error);
    res.status(500).json({ error: error.message });
  }
});

// GET /api/documents/report/:code — 获取研报结构化数据
router.get('/report/:code', async (req, res) => {
  try {
    const result = await structureTool.extractReport(req.params.code);
    res.json(result);
  } catch (error) {
    console.error('[Documents/Report] Error:', error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
