// routes/sessions.js — 会话管理 API
import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { getSessions, saveSession, getSession, deleteSession } from '../db/store.js';

const router = Router();

// GET /api/sessions — 获取会话列表
router.get('/', (req, res) => {
  try {
    const sessions = getSessions().map(s => ({
      id: s.id,
      title: s.title,
      created_at: s.created_at,
      updated_at: s.updated_at,
      message_count: s.messages?.length || 0,
    }));
    res.json({ items: sessions, total: sessions.length });
  } catch (error) {
    console.error('[Sessions] Error:', error);
    res.status(500).json({ error: error.message });
  }
});

// POST /api/sessions — 创建新会话
router.post('/', (req, res) => {
  try {
    const { title } = req.body;
    const session = {
      id: uuidv4(),
      title: title || '新会话',
      messages: [],
    };
    saveSession(session);
    res.status(201).json(session);
  } catch (error) {
    console.error('[Sessions/POST] Error:', error);
    res.status(500).json({ error: error.message });
  }
});

// GET /api/sessions/:id — 获取指定会话
router.get('/:id', (req, res) => {
  try {
    const session = getSession(req.params.id);
    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }
    res.json(session);
  } catch (error) {
    console.error('[Sessions/:id] Error:', error);
    res.status(500).json({ error: error.message });
  }
});

// DELETE /api/sessions/:id — 删除会话
router.delete('/:id', (req, res) => {
  try {
    deleteSession(req.params.id);
    res.json({ success: true });
  } catch (error) {
    console.error('[Sessions/DELETE] Error:', error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
