import express from 'express';
import dotenv from 'dotenv';
import CourseDatabase from './database.js';
import ContentSummarizer from './summarizer.js';
import crypto from 'crypto';

dotenv.config();

const app = express();
const PORT = process.env.API_PORT || 3000;

const db = new CourseDatabase(process.env.DATABASE_PATH || './database.db');
const summarizer = new ContentSummarizer(process.env.CLAUDE_API_KEY);

function generateId(text) {
  return crypto.createHash('md5').update(text).digest('hex');
}

app.use(express.json());

app.get('/health', (req, res) => {
  res.json({ status: 'online', timestamp: new Date().toISOString() });
});

app.get('/api/documents', (req, res) => {
  try {
    const docs = db.getDocuments();
    res.json({ success: true, count: docs.length, documents: docs });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/modules', (req, res) => {
  try {
    const modules = db.getModules();
    res.json({ success: true, count: modules.length, modules });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/videos', (req, res) => {
  try {
    const videos = db.getVideos();
    res.json({ success: true, count: videos.length, videos });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/search', (req, res) => {
  try {
    const query = req.query.q;
    if (!query) {
      return res.status(400).json({ success: false, error: 'Missing query parameter' });
    }

    const results = db.searchDocuments(query);
    res.json({ success: true, query, count: results.length, results });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/api/ask', async (req, res) => {
  try {
    const { question } = req.body;
    if (!question) {
      return res.status(400).json({ success: false, error: 'Missing question parameter' });
    }

    const docs = db.getDocuments();
    if (docs.length === 0) {
      return res.status(400).json({ success: false, error: 'No documents in database' });
    }

    const context = docs
      .map(doc => `Document: ${doc.title}\n${doc.summary || doc.rawContent}`)
      .join('\n\n---\n\n');

    const answer = await summarizer.answerQuestion(question, context);
    const conversationId = generateId(question);
    db.addConversation(conversationId, question, answer, docs.map(d => ({ title: d.title, id: d.id })));

    res.json({
      success: true,
      conversationId,
      question,
      answer,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/ask', async (req, res) => {
  try {
    const question = req.query.q;
    if (!question) {
      return res.status(400).json({ success: false, error: 'Missing q parameter' });
    }

    const docs = db.getDocuments();
    if (docs.length === 0) {
      return res.status(400).json({ success: false, error: 'No documents in database' });
    }

    const context = docs
      .map(doc => `Document: ${doc.title}\n${doc.summary || doc.rawContent}`)
      .join('\n\n---\n\n');

    const answer = await summarizer.answerQuestion(question, context);
    const conversationId = generateId(question);
    db.addConversation(conversationId, question, answer, docs.map(d => ({ title: d.title, id: d.id })));

    res.json({
      success: true,
      conversationId,
      question,
      answer,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/stats', (req, res) => {
  try {
    const { modules, documents, videos } = db.getAllContent();
    const lastSync = db.getMetadata('last_sync');

    res.json({
      success: true,
      stats: {
        modules: modules.length,
        documents: documents.length,
        videos: videos.length,
        lastSync: lastSync || 'Never',
        timestamp: new Date().toISOString()
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: 'Endpoint not found',
    availableEndpoints: [
      'GET /health',
      'GET /api/documents',
      'GET /api/modules',
      'GET /api/videos',
      'GET /api/search?q=term',
      'GET /api/ask?q=question',
      'POST /api/ask',
      'GET /api/stats'
    ]
  });
});

app.listen(PORT, () => {
  console.log(`\n🚀 Skool Course Analyzer API running on http://localhost:${PORT}`);
  console.log(`📊 Health check: http://localhost:${PORT}/health`);
  console.log(`❓ Try asking: http://localhost:${PORT}/api/ask?q=what%20is%20the%20course%20about\n`);
});

process.on('SIGINT', () => {
  console.log('\n👋 Shutting down...');
  db.close();
  process.exit(0);
});
