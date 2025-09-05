/**
 * Test script to compare old vs new transcript formats
 */

const { GoogleGenerativeAI } = require('@google/generative-ai');

// Initialize Gemini AI
const genAI = new GoogleGenerativeAI('AIzaSyDBMfONaAzpc_bv1xI-r0M22O4rV8h-TwI');

// Old format transcript (what you had before)
const oldTranscript = `1. Action: initial_load

2. Performance (navigation): DCL=850ms, Load=1075ms, FCP=0ms, LCP=0ms

3. Clicked on div (Class: flt_fsw_inputBox searchCity inactiveWidget activeWidget)

4. Clicked on p (Class: hsw_sectionTitle font12 latoBlack greyText)

5. Clicked on p (Class: font12 greyText appendBottom3 lineHeight14)

6. Clicked on p (Class: blackText font20 code lineHeight36)

7. Clicked on input (ID: departure) (Class: fsw_inputField font20)

8. Clicked on div (Class: dateInnerCell)

9. Clicked on p (Class: latoBlack font12 greyText lineHeight16)

10. Clicked on div (Class: dateInnerCell)

11. Clicked on label

12. Clicked on input (ID: return) (Class: fsw_inputField font20)

13. Clicked on div (Class: dateInnerCell)

14. Clicked on a (Class: primaryBtn font24 latoBold widgetSearchBtn )

15. Action: beforeunload

16. Action: form_change

17. Action: form_change`;

const url = 'https://www.makemytrip.com/flight/search';

// Gemini prompt template for Playwright conversion
const PLAYWRIGHT_PROMPT = `
You are an expert at converting user action transcripts into Playwright JavaScript test code.

Convert the following user action transcript into a complete Playwright test script:

TRANSCRIPT:
${oldTranscript}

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
`;

async function testOldFormat() {
  try {
    console.log('🚀 Testing LLM conversion with OLD transcript format...\n');
    
    console.log('📝 Input Transcript (OLD FORMAT):');
    console.log('=================================');
    console.log(oldTranscript);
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

    console.log('✅ Generated Playwright Code (from OLD format):');
    console.log('==============================================');
    console.log(cleanCode);
    
  } catch (error) {
    console.error('❌ Error during conversion:', error);
  }
}

// Run the test
testOldFormat();
