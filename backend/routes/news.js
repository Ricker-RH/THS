// routes/news.js — 资讯 API
import { Router } from 'express';
import { getNews, getNewsItem } from '../mock/mockNews.js';

const router = Router();

// GET /api/news — 获取资讯列表
router.get('/', (req, res) => {
  try {
    const { category = 'all', limit = 20, offset = 0 } = req.query;
    const result = getNews({
      category: String(category).toLowerCase(),
      limit: parseInt(limit, 10),
      offset: parseInt(offset, 10),
    });
    res.json(result);
  } catch (error) {
    console.error('[News] Error:', error);
    res.status(500).json({ error: error.message });
  }
});

// GET /api/news/:id — 获取单条资讯
router.get('/:id', (req, res) => {
  const item = getNewsItem(req.params.id);
  if (!item) {
    return res.status(404).json({ error: 'News item not found' });
  }
  res.json(item);
});

export default router;
