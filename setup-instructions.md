# 🎭 Playwright Code Generator Setup

Convert your user action transcripts to Playwright test scripts using Gemini AI!

## 🚀 Quick Setup

### 1. **Install Dependencies**
```bash
npm install
```

### 2. **Configure Environment**
Create a `.env` file with your credentials:
```bash
cp env.example .env
```

Edit `.env` with your actual values:
```env
# MongoDB Atlas Connection
MONGODB_URI=mongodb+srv://your-username:your-password@cluster0.xlatdc7.mongodb.net/user_actions?retryWrites=true&w=majority

# Gemini API Key
GEMINI_API_KEY=your-actual-gemini-api-key

# Server Port
PORT=3001
```

### 3. **Get Gemini API Key**
1. Go to [Google AI Studio](https://makersuite.google.com/app/apikey)
2. Create a new API key
3. Copy it to your `.env` file

### 4. **Start the Services**

**Terminal 1 - Original Server (for Chrome Extension):**
```bash
node server.js
```

**Terminal 2 - Gemini Converter Server:**
```bash
node gemini-converter.js
```

### 5. **Open the Web Interface**
Open `playwright-converter.html` in your browser

## 🔄 How It Works

1. **Record Actions**: Use the Chrome extension to record user actions
2. **Export to MongoDB**: Click "Export TXT" - data saves to MongoDB Atlas
3. **Select Session**: Choose a session in the web interface
4. **Generate Code**: AI converts transcript to Playwright JavaScript
5. **Copy & Use**: Copy the generated code for your Playwright tests

## 📊 Data Flow

```
Chrome Extension → MongoDB Atlas → Gemini AI → Playwright Code
```

## 🎯 Example Output

**Input (Transcript):**
```
1. Clicked on button (ID: submit)
2. Typed "hello@example.com" in input field
3. Clicked on div (Class: login-form)
```

**Output (Playwright Code):**
```javascript
import { test, expect } from '@playwright/test';

test('User Action Flow', async ({ page }) => {
  await page.goto('https://example.com');
  
  await page.getByRole('button', { name: 'Submit' }).click();
  await page.getByRole('textbox').fill('hello@example.com');
  await page.locator('.login-form').click();
  
  await expect(page).toHaveURL(/success/);
});
```

## 🛠️ API Endpoints

- `GET /api/sessions` - List all recorded sessions
- `GET /api/sessions/:sessionId` - Get specific session details
- `POST /api/convert/:sessionId` - Convert session to Playwright code
- `GET /health` - Check server status

## 🔧 Troubleshooting

### MongoDB Connection Issues
- Verify your Atlas connection string
- Check if your IP is whitelisted in Atlas
- Ensure database name is `user_actions`

### Gemini API Issues
- Verify your API key is correct
- Check if you have API quota remaining
- Ensure the API key has proper permissions

### Server Issues
- Make sure both servers are running on different ports
- Check console logs for error messages
- Verify all dependencies are installed

## 📝 Usage Tips

1. **Better Transcripts**: The more detailed your recorded actions, the better the generated code
2. **Review Generated Code**: Always review and test the generated Playwright code
3. **Customize Prompts**: Modify the prompt in `gemini-converter.js` for different output styles
4. **Batch Processing**: You can process multiple sessions programmatically using the API

## 🎉 You're Ready!

Your system is now set up to automatically convert user action recordings into Playwright test scripts using AI!
