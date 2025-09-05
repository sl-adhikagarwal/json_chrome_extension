# User Action Recorder Chrome Extension

A comprehensive Chrome Extension that records user interactions and converts them into Playwright-compatible test code using AI.

## 🚀 Features

### Core Recording Capabilities
- **User Actions**: Clicks, typing, scrolling, navigation
- **Advanced Signals**: Network requests, performance metrics, errors
- **Element Identification**: CSS selectors, XPath, semantic descriptions
- **Real-time Transcript**: Live view of user actions in popup
- **Dual Output**: Human-readable transcript + structured JSON data

### AI Integration
- **Gemini LLM**: Converts transcripts to Playwright JavaScript code
- **Smart Filtering**: Removes noise, focuses on meaningful actions
- **LLM-Optimized**: Transcripts designed for AI understanding

### Storage Options
- **MongoDB Atlas**: Cloud database integration
- **Filesystem**: Local file storage fallback
- **Export Formats**: Clean TXT and JSON files

## 📁 Project Structure

```
├── manifest.json              # Chrome Extension configuration
├── popup.html                 # Extension popup UI
├── popup.js                   # Popup logic and UI management
├── background.js              # Background service worker
├── content.js                 # Content script for action recording
├── recorder.js                # Advanced signal capture
├── server.js                  # Node.js backend server
├── gemini-converter.js        # AI conversion service
├── playwright-converter.html  # Web UI for code generation
├── package.json               # Node.js dependencies
├── env.example                # Environment variables template
├── transcripts/               # Local transcript storage
└── icons/                     # Extension icons
```

## 🛠️ Setup Instructions

### 1. Chrome Extension Setup

1. **Load the Extension**:
   - Open Chrome → Extensions → Developer mode
   - Click "Load unpacked" → Select this folder
   - Extension will appear in your toolbar

2. **Grant Permissions**:
   - Click the extension icon
   - Allow permissions when prompted

### 2. Backend Server Setup

1. **Install Dependencies**:
   ```bash
   npm install
   ```

2. **Configure Environment** (Optional):
   ```bash
   cp env.example .env
   # Edit .env with your MongoDB Atlas URI and Gemini API key
   ```

3. **Start the Server**:
   ```bash
   node server.js
   ```
   Server runs on `http://localhost:3000`

### 3. AI Conversion Setup

1. **Start Gemini Converter**:
   ```bash
   node gemini-converter.js
   ```
   Converter runs on `http://localhost:3001`

2. **Access Web UI**:
   - Open `playwright-converter.html` in browser
   - Enter your Gemini API key
   - Select a session to convert

## 📖 Usage Guide

### Recording User Actions

1. **Start Recording**:
   - Click extension icon
   - Click "Start Recording"
   - Perform actions on any website

2. **View Live Transcript**:
   - Transcript updates in real-time
   - Shows meaningful user actions only
   - Filters out technical noise

3. **Stop Recording**:
   - Click "Stop Recording"
   - Or navigate to a different tab

### Exporting Data

1. **Export Transcript**:
   - Click "📄 Export TXT" for clean text
   - Click "📊 Export JSON" for structured data
   - Data automatically stored in database

2. **View Stored Data**:
   - Check `transcripts/` folder for local files
   - Use MongoDB queries for database records

### Converting to Playwright Code

1. **Open Converter UI**:
   - Navigate to `playwright-converter.html`
   - Enter your Gemini API key

2. **Select Session**:
   - Choose from available recorded sessions
   - Click "Generate Playwright Code"

3. **Copy Generated Code**:
   - Copy the generated JavaScript
   - Use in your Playwright test suite

## 🔧 Configuration

### Environment Variables

Create a `.env` file with:

```env
# MongoDB Atlas (optional - uses filesystem if not provided)
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/database

# Gemini API Key (required for AI conversion)
GEMINI_API_KEY=your_gemini_api_key_here
```

### Storage Modes

- **MongoDB Mode**: When `MONGODB_URI` is provided
- **Filesystem Mode**: When no MongoDB URI (default)
- **Hybrid**: Server supports both modes

## 📊 Data Formats

### Transcript Format (LLM-Optimized)

```
1. User loaded the page and it became ready for interaction
2. User clicked on the "Search" button
3. User entered text in the "Enter your search query" field: "playwright"
4. System successfully loaded search-results data from api.example.com
5. User scrolled down significantly to position 450px from the top
```

### JSON Format

```json
{
  "sessionId": "session_1756980558136_g2qb9ux5o",
  "url": "https://example.com",
  "transcript": "User clicked on the button...",
  "actions": [...],
  "totalActions": 5,
  "jsonData": {...},
  "createdAt": "2025-09-04T11:19:10.124Z"
}
```

## 🎯 Key Features Explained

### Smart Transcript Generation

The extension generates LLM-friendly descriptions:

- **User Actions**: "User clicked on the 'Submit' button"
- **System Events**: "System successfully loaded data from api.example.com"
- **Navigation**: "User navigated to the products page on example.com"
- **Performance**: "System performance: Large Task completed in 67ms"

### Noise Filtering

Automatically filters out:
- DOM attribute changes
- Focus events
- Resource timing data
- Page visibility changes
- Meaningless child list changes

### Element Identification

Prioritizes meaningful selectors:
1. `aria-label` attributes
2. `data-testid` attributes
3. Element text content
4. Clean CSS classes
5. Element IDs (excluding generated ones)

## 🔍 Troubleshooting

### Common Issues

1. **"Failed to fetch" Error**:
   - Ensure `server.js` is running
   - Check if port 3000 is available
   - Try both localhost and 127.0.0.1

2. **Extension Not Recording**:
   - Refresh the page after starting recording
   - Check browser console for errors
   - Ensure extension has proper permissions

3. **MongoDB Connection Issues**:
   - Verify MongoDB Atlas URI
   - Check network connectivity
   - Server falls back to filesystem mode

4. **Gemini API Errors**:
   - Verify API key is correct
   - Check API quota limits
   - Ensure internet connectivity

### Debug Commands

```bash
# Check server health
curl http://localhost:3000/health

# Check converter health
curl http://localhost:3001/health

# View stored transcripts
ls transcripts/

# Test MongoDB connection
node mongodb-demo.js
```

## 🚀 Advanced Usage

### Customizing Transcript Generation

Edit `background.js` to modify how actions are described:

```javascript
generateClickDescription(actionData) {
  // Customize click descriptions
  return 'User clicked on ' + elementDescription;
}
```

### Adding New Action Types

Extend the `generateTranscript` function in `background.js`:

```javascript
case 'custom_action':
  return 'User performed custom action: ' + actionData.details;
```

### Custom Playwright Prompts

Modify the `PLAYWRIGHT_PROMPT` in `gemini-converter.js`:

```javascript
const PLAYWRIGHT_PROMPT = `
Your custom prompt here...
{transcript}
{url}
`;
```

## 📝 API Endpoints

### Server API (`localhost:3000`)

- `POST /api/actions` - Store transcript data
- `GET /health` - Server health check

### Converter API (`localhost:3001`)

- `GET /api/sessions` - List all sessions
- `GET /api/sessions/:sessionId` - Get specific session
- `POST /api/convert/:sessionId` - Convert to Playwright code
- `GET /health` - Converter health check

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## 📄 License

MIT License - see LICENSE file for details

## 🆘 Support

For issues and questions:
1. Check the troubleshooting section
2. Review browser console logs
3. Check server logs
4. Open an issue on GitHub

---

**Happy Testing! 🎉**

This extension makes it easy to record user interactions and convert them into automated Playwright tests, saving time and ensuring comprehensive test coverage.
