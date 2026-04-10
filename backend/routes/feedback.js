// routes/feedback.js — 用户反馈 API（Evolution 反馈迭代）
import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { existsSync, readFileSync, writeFileSync } from 'fs';

const router = Router();
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// 反馈数据存储路径
const FEEDBACK_FILE = join(__dirname, '..', '..', 'data', 'feedback.json');

// 确保文件存在
function ensureFeedbackFile() {
  if (!existsSync(FEEDBACK_FILE)) {
    writeFileSync(FEEDBACK_FILE, JSON.stringify({ feedbacks: [] }, null, 2));
  }
}

// 读取反馈数据
function readFeedbacks() {
  ensureFeedbackFile();
  try {
    return JSON.parse(readFileSync(FEEDBACK_FILE, 'utf-8'));
  } catch {
    return { feedbacks: [] };
  }
}

// 写入反馈数据
function writeFeedbacks(data) {
  writeFileSync(FEEDBACK_FILE, JSON.stringify(data, null, 2));
}

// ══════════════════════════════════════════════
// POST /api/feedback — 提交反馈
// ══════════════════════════════════════════════
router.post('/', (req, res) => {
  try {
    const { session_id, message_index, rating, correct_data, incorrect_data, comment } = req.body;

    // 验证必填字段
    if (!session_id || rating === undefined) {
      return res.status(400).json({ error: 'session_id 和 rating 是必填项' });
    }

    // rating: 'up' | 'down' | number (1-5)
    const validRatings = ['up', 'down', 1, 2, 3, 4, 5];
    if (!validRatings.includes(rating)) {
      return res.status(400).json({ error: 'rating 必须是 up/down 或 1-5 的数字' });
    }

    const feedback = {
      id: uuidv4(),
      session_id,
      message_index: message_index ?? -1,
      rating: typeof rating === 'string' ? rating : (rating >= 4 ? 'up' : 'down'),
      // 用户纠正数据
      correct_data: correct_data || null,  // 用户认为正确的数据
      incorrect_data: incorrect_data || null,  // 用户标记的错误数据
      comment: comment || '',
      // 元数据
      created_at: new Date().toISOString(),
      source: 'user_feedback'
    };

    // 存储反馈
    const data = readFeedbacks();
    data.feedbacks.push(feedback);
    writeFeedbacks(data);

    console.log(`[Feedback] 新反馈: session=${session_id}, rating=${feedback.rating}`);

    res.status(201).json({
      success: true,
      feedback_id: feedback.id,
      message: '反馈已收录，感谢您的纠正'
    });

  } catch (error) {
    console.error('[Feedback] Error:', error);
    res.status(500).json({ error: error.message });
  }
});

// ══════════════════════════════════════════════
// GET /api/feedback — 获取反馈统计
// ══════════════════════════════════════════════
router.get('/', (req, res) => {
  try {
    const data = readFeedbacks();
    const feedbacks = data.feedbacks || [];

    // 统计
    const stats = {
      total: feedbacks.length,
      up: feedbacks.filter(f => f.rating === 'up').length,
      down: feedbacks.filter(f => f.rating === 'down').length,
      accuracy_rate: feedbacks.length > 0
        ? ((feedbacks.filter(f => f.rating === 'up').length / feedbacks.length) * 100).toFixed(1) + '%'
        : 'N/A'
    };

    // 最近反馈
    const recent = feedbacks
      .slice(-20)
      .map(f => ({
        id: f.id,
        session_id: f.session_id.slice(0, 8) + '...',
        rating: f.rating,
        comment: f.comment?.slice(0, 50) || '',
        created_at: f.created_at
      }));

    res.json({ stats, recent });

  } catch (error) {
    console.error('[Feedback/GET] Error:', error);
    res.status(500).json({ error: error.message });
  }
});

// ══════════════════════════════════════════════
// DELETE /api/feedback/:id — 删除反馈（可选）
// ══════════════════════════════════════════════
router.delete('/:id', (req, res) => {
  try {
    const data = readFeedbacks();
    const originalLength = data.feedbacks.length;
    data.feedbacks = data.feedbacks.filter(f => f.id !== req.params.id);

    if (data.feedbacks.length === originalLength) {
      return res.status(404).json({ error: '反馈不存在' });
    }

    writeFeedbacks(data);
    res.json({ success: true });

  } catch (error) {
    console.error('[Feedback/DELETE] Error:', error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
