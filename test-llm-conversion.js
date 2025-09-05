/**
 * Test script to demonstrate LLM conversion with improved transcript
 */

const { GoogleGenerativeAI } = require('@google/generative-ai');

// Initialize Gemini AI
const genAI = new GoogleGenerativeAI('AIzaSyDBMfONaAzpc_bv1xI-r0M22O4rV8h-TwI');

// Your improved transcript
const improvedTranscript = `1. User loaded the page and it became ready for interaction

2. Page loaded successfully - DOM became interactive in 850ms, fully loaded in 1075ms

3. User clicked on the search city input box

4. User clicked on the departure input field (input field)

5. User clicked on the return input field (input field)

6. User clicked on the search button (button)

7. User navigated away from the page`;

const url = 'https://www.makemytrip.com/flight/search';

// Gemini prompt template for Playwright conversion
const PLAYWRIGHT_PROMPT = `
You are an expert at converting user action transcripts into Playwright JavaScript test code.

Convert the following user action transcript into a complete Playwright test script:

TRANSCRIPT:
${improvedTranscript}

URL: ${url}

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

async function testConversion() {
  try {
    console.log('🚀 Testing LLM conversion with improved transcript...\n');
    
    console.log('📝 Input Transcript:');
    console.log('==================');
    console.log(improvedTranscript);
    console.log('\n');
    
    console.log('🤖 Generating Playwright code with Gemini...\n');
    
    // Generate Playwright code using Gemini
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
    const result = await model.generateContent(PLAYWRIGHT_PROMPT);
    const response = await result.response;
    const playwrightCode = response.text();

    // Clean up the response (remove markdown formatting if present)
    const cleanCode = playwrightCode
      .replace(/```javascript\n?/g, '')
      .replace(/```\n?/g, '')
      .trim();

    console.log('✅ Generated Playwright Code:');
    console.log('=============================');
    console.log(cleanCode);
    
  } catch (error) {
    console.error('❌ Error during conversion:', error);
  }
}

// Run the test
testConversion();
