/**
 * MongoDB Backend Server for User Action Recorder
 * Automatically stores transcript data when exported
 */

const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

  // MongoDB Connection (optional)
  const MONGODB_URI = process.env.MONGODB_URI || '';
  let db = { readyState: 0 };
  if (MONGODB_URI) {
    mongoose.connect(MONGODB_URI, { useNewUrlParser: true, useUnifiedTopology: true });
    db = mongoose.connection;
    db.on('error', console.error.bind(console, 'MongoDB connection error:'));
    db.once('open', () => {
      console.log('Connected to MongoDB successfully');
    });
  } else {
    console.log('MongoDB URI not provided. Running in file storage mode.');
  }

// MongoDB Schema
const userActionSchema = new mongoose.Schema({
  sessionId: { type: String, required: true, index: true },
  url: { type: String, required: true },
  transcript: { type: String, required: true },
  actions: [{
    number: { type: Number, required: true },
    text: { type: String, required: true }
  }],
  totalActions: { type: Number, required: true },
  jsonData: { type: mongoose.Schema.Types.Mixed }, // Store full JSON data
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

const UserAction = mongoose.models.UserAction || mongoose.model('UserAction', userActionSchema);

// Ensure transcripts folder exists
const TRANSCRIPTS_DIR = path.join(process.cwd(), 'transcripts');
try {
  if (!fs.existsSync(TRANSCRIPTS_DIR)) fs.mkdirSync(TRANSCRIPTS_DIR, { recursive: true });
} catch (_) {}

// Routes
app.get('/', (req, res) => {
  res.json({ 
    message: 'User Action Recorder API', 
    status: 'running',
    endpoints: {
      'POST /api/actions': 'Store user action data',
      'GET /api/actions': 'Get all stored actions',
      'GET /api/actions/:sessionId': 'Get actions by session ID'
    }
  });
});

// Store user action data
app.post('/api/actions', async (req, res) => {
  try {
    const { sessionId, url, transcript, actions, totalActions, jsonData } = req.body;

    if (!sessionId || !url || !transcript) {
      return res.status(400).json({ 
        error: 'Missing required fields: sessionId, url, transcript' 
      });
    }

    // If Mongo configured, store there; otherwise store to files
    if (MONGODB_URI) {
      let userAction = await UserAction.findOne({ sessionId });
      if (userAction) {
        userAction.transcript = transcript;
        userAction.actions = actions;
        userAction.totalActions = totalActions;
        userAction.jsonData = jsonData;
        userAction.updatedAt = new Date();
      } else {
        userAction = new UserAction({ sessionId, url, transcript, actions, totalActions, jsonData });
      }
      await userAction.save();
      return res.json({ success: true, message: 'Stored in MongoDB', sessionId, totalActions });
    }

    // File storage mode
    const txtPath = path.join(TRANSCRIPTS_DIR, `${sessionId}.txt`);
    const metaPath = path.join(TRANSCRIPTS_DIR, `${sessionId}.json`);
    fs.writeFileSync(txtPath, transcript, 'utf8');
    fs.writeFileSync(metaPath, JSON.stringify({ sessionId, url, totalActions, actions, savedAt: new Date().toISOString() }, null, 2));
    return res.json({ success: true, message: 'Stored on disk', sessionId, totalActions });

  } catch (error) {
    console.error('Error storing user actions:', error);
    res.status(500).json({ 
      error: 'Failed to store user actions',
      details: error.message 
    });
  }
});

// Get all stored actions
app.get('/api/actions', async (req, res) => {
  try {
    if (MONGODB_URI) {
      const { page = 1, limit = 10 } = req.query;
      const skip = (page - 1) * limit;
      const actions = await UserAction.find()
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit))
        .select('sessionId url totalActions createdAt updatedAt');
      const total = await UserAction.countDocuments();
      return res.json({ success: true, data: actions, pagination: { page: parseInt(page), limit: parseInt(limit), total, pages: Math.ceil(total / limit) } });
    }

    // File storage listing
    const files = fs.readdirSync(TRANSCRIPTS_DIR).filter(f => f.endsWith('.json'));
    const data = files.map(f => {
      try {
        const meta = JSON.parse(fs.readFileSync(path.join(TRANSCRIPTS_DIR, f), 'utf8'));
        return { sessionId: meta.sessionId, url: meta.url, totalActions: meta.totalActions, createdAt: meta.savedAt };
      } catch { return null; }
    }).filter(Boolean).sort((a,b)=> new Date(b.createdAt)-new Date(a.createdAt));
    return res.json({ success: true, data });

  } catch (error) {
    console.error('Error fetching actions:', error);
    res.status(500).json({ 
      error: 'Failed to fetch actions',
      details: error.message 
    });
  }
});

// Get actions by session ID
app.get('/api/actions/:sessionId', async (req, res) => {
  try {
    const { sessionId } = req.params;
    if (MONGODB_URI) {
      const userAction = await UserAction.findOne({ sessionId });
      if (!userAction) return res.status(404).json({ error: 'Session not found' });
      return res.json({ success: true, data: userAction });
    }

    const txtPath = path.join(TRANSCRIPTS_DIR, `${sessionId}.txt`);
    const metaPath = path.join(TRANSCRIPTS_DIR, `${sessionId}.json`);
    if (!fs.existsSync(txtPath) || !fs.existsSync(metaPath)) return res.status(404).json({ error: 'Session not found' });
    const transcript = fs.readFileSync(txtPath, 'utf8');
    const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
    return res.json({ success: true, data: { ...meta, transcript } });

  } catch (error) {
    console.error('Error fetching session:', error);
    res.status(500).json({ 
      error: 'Failed to fetch session',
      details: error.message 
    });
  }
});

// Health check
app.get('/health', (req, res) => {
  res.json({ 
    status: 'healthy', 
    timestamp: new Date().toISOString(),
    mongodb: db.readyState === 1 ? 'connected' : 'disconnected',
    storage: MONGODB_URI ? 'mongodb' : 'filesystem'
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`MongoDB URI: ${MONGODB_URI}`);
});

module.exports = app;
