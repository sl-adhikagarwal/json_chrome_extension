/**
 * Gemini LLM Integration for Converting User Actions to Playwright Code
 * Fetches transcript from MongoDB and converts to Playwright JavaScript
 */

const express = require('express');
const mongoose = require('mongoose');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));

// MongoDB Connection (Atlas)
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb+srv://adhikagarwal16:OjBydxlozgbZm8ZK@taas.xlatdc7.mongodb.net/user_actions?retryWrites=true&w=majority';


mongoose.connect(MONGODB_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
});

const db = mongoose.connection;
db.on('error', console.error.bind(console, 'MongoDB connection error:'));
db.once('open', () => {
  console.log('Connected to MongoDB Atlas successfully');
});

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
  jsonData: { type: mongoose.Schema.Types.Mixed },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

const UserAction = mongoose.model('UserAction', userActionSchema);

// Initialize Gemini AI
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || 'AIzaSyDBMfONaAzpc_bv1xI-r0M22O4rV8h-TwI');

// Gemini prompt template for Playwright conversion
const PLAYWRIGHT_PROMPT = `
You are an expert at converting user action transcripts into Playwright JavaScript test code.

Convert the following user action transcript into  a complete Playwright test script:

TRANSCRIPT:
{transcript}

URL: {url}

REQUIREMENTS:
1. Create a complete Playwright test function
2. Use proper Playwright selectors (getByRole, getByText, getByTestId, etc.)
3. Include proper waits and assertions
4. Handle dynamic content appropriately
5. Use realistic test data
6. Include proper error handling
7. Make the code production-ready

OUTPUT FORMAT:
Return ONLY the JavaScript code, no explanations or markdown formatting.

Example structure:
\`\`\`javascript
import { test, expect } from '@playwright/test';

test('User Action Flow', async ({ page }) => {
  // Navigate to the page
  await page.goto('URL_HERE');
  
  // User actions converted to Playwright steps
  // ... your converted code here
  
  // Assertions
  // ... your assertions here
});
\`\`\`
`;

// Routes
app.get('/', (req, res) => {
  res.json({ 
    message: 'Gemini Playwright Converter API', 
    status: 'running',
    endpoints: {
      'POST /api/convert/:sessionId': 'Convert session transcript to Playwright code',
      'GET /api/sessions': 'Get all available sessions',
      'GET /api/sessions/:sessionId': 'Get specific session details'
    }
  });
});

// Get all sessions
app.get('/api/sessions', async (req, res) => {
  try {
    const sessions = await UserAction.find()
      .select('sessionId url totalActions createdAt')
      .sort({ createdAt: -1 })
      .limit(50);

    res.json({
      success: true,
      data: sessions
    });
  } catch (error) {
    console.error('Error fetching sessions:', error);
    res.status(500).json({ 
      error: 'Failed to fetch sessions',
      details: error.message 
    });
  }
});

// Get specific session
app.get('/api/sessions/:sessionId', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const session = await UserAction.findOne({ sessionId });
    
    if (!session) {
      return res.status(404).json({ 
        error: 'Session not found' 
      });
    }

    res.json({
      success: true,
      data: session
    });
  } catch (error) {
    console.error('Error fetching session:', error);
    res.status(500).json({ 
      error: 'Failed to fetch session',
      details: error.message 
    });
  }
});

// Convert transcript to Playwright code
app.post('/api/convert/:sessionId', async (req, res) => {
  try {
    const { sessionId } = req.params;
    
    // Fetch session from MongoDB
    const session = await UserAction.findOne({ sessionId });
    
    if (!session) {
      return res.status(404).json({ 
        error: 'Session not found' 
      });
    }

    // Prepare prompt for Gemini
    const prompt = PLAYWRIGHT_PROMPT
      .replace('{transcript}', session.transcript)
      .replace('{url}', session.url);

    // Generate Playwright code using Gemini
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
    const result = await model.generateContent(prompt);
    const response = await result.response;
    const playwrightCode = response.text();

    // Clean up the response (remove markdown formatting if present)
    const cleanCode = playwrightCode
      .replace(/```javascript\n?/g, '')
      .replace(/```\n?/g, '')
      .trim();

    res.json({
      success: true,
      sessionId: session.sessionId,
      url: session.url,
      totalActions: session.totalActions,
      playwrightCode: cleanCode,
      originalTranscript: session.transcript,
      generatedAt: new Date().toISOString()
    });

  } catch (error) {
    console.error('Error converting to Playwright:', error);
    res.status(500).json({ 
      error: 'Failed to convert transcript',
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
    gemini: process.env.GEMINI_API_KEY ? 'configured' : 'not configured'
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`Gemini Converter Server running on http://localhost:${PORT}`);
  console.log(`MongoDB URI: ${MONGODB_URI}`);
  console.log(`Gemini API Key: ${process.env.GEMINI_API_KEY ? 'Configured' : 'Not configured'}`);
});

module.exports = app;
