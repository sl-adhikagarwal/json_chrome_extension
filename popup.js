/**
 * Popup script for User Action Recorder Chrome Extension
 * Handles UI interactions, live updates, and data export
 */

class PopupController {
  constructor() {
    this.isRecording = false;
    this.actionCount = 0;
    this.transcriptData = [];
    this.jsonData = [];
    this.apiKey = null;
    
    this.initializeElements();
    this.bindEvents();
    this.loadState();
    this.loadApiKey();
    this.setupMessageListener();
  }

  /**
   * Initialize DOM element references
   */
  initializeElements() {
    this.elements = {
      statusDot: document.getElementById('statusDot'),
      statusText: document.getElementById('statusText'),
      actionCount: document.getElementById('actionCount'),
      startBtn: document.getElementById('startBtn'),
      stopBtn: document.getElementById('stopBtn'),
      clearBtn: document.getElementById('clearBtn'),
      transcriptContent: document.getElementById('transcriptContent'),
      exportTxtBtn: document.getElementById('exportTxtBtn'),
      exportJsonBtn: document.getElementById('exportJsonBtn'),
      // Gemini elements
      geminiApiKey: document.getElementById('geminiApiKey'),
      saveApiKeyBtn: document.getElementById('saveApiKeyBtn'),
      convertBtn: document.getElementById('convertBtn'),
      copyCodeBtn: document.getElementById('copyCodeBtn'),
      conversionOutput: document.getElementById('conversionOutput')
    };
  }

  /**
   * Bind event listeners to UI elements
   */
  bindEvents() {
    this.elements.startBtn.addEventListener('click', () => this.startRecording());
    this.elements.stopBtn.addEventListener('click', () => this.stopRecording());
    this.elements.clearBtn.addEventListener('click', () => this.clearData());
    this.elements.exportTxtBtn.addEventListener('click', () => this.exportTranscript());
    this.elements.exportJsonBtn.addEventListener('click', () => this.exportJson());
    
    // Gemini events
    this.elements.saveApiKeyBtn.addEventListener('click', () => this.saveApiKey());
    this.elements.convertBtn.addEventListener('click', () => this.convertToPlaywright());
    this.elements.copyCodeBtn.addEventListener('click', () => this.copyCode());
  }

  /**
   * Set up message listener for real-time updates from background script
   */
  setupMessageListener() {
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      if (message.type === 'TRANSCRIPT_UPDATE') {
        this.updateTranscript(message.data);
      } else if (message.type === 'RECORDING_STATE_CHANGE') {
        this.updateRecordingState(message.isRecording);
      } else if (message.type === 'ACTION_COUNT_UPDATE') {
        this.updateActionCount(message.count);
      } else if (message.type === 'NEW_ACTION') {
        this.appendNewAction(message.data);
      }
    });
  }

  /**
   * Load current state from background script
   */
  async loadState() {
    try {
      const response = await chrome.runtime.sendMessage({ type: 'GET_STATE' });
      if (response) {
        this.isRecording = !!response.isRecording;
        this.actionCount = Number.isFinite(response.actionCount) ? response.actionCount : 0;
        this.transcriptData = response.transcriptData || [];
        this.jsonData = response.jsonData || [];
        
        this.updateUI();
        this.updateTranscriptDisplay();
        this.updateConvertButton();
      }
    } catch (error) {
      console.error('Failed to load state:', error);
    }
  }

  /**
   * Start recording user actions
   */
  async startRecording() {
    try {
      // Get the current active tab
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      
      if (!tab) {
        this.showError('No active tab found');
        return;
      }

      // Send message to background script to start recording
      await chrome.runtime.sendMessage({
        type: 'START_RECORDING',
        tabId: tab.id,
        url: tab.url
      });

      this.isRecording = true;
      this.updateUI();
      
    } catch (error) {
      console.error('Failed to start recording:', error);
      this.showError('Failed to start recording');
    }
  }

  /**
   * Stop recording user actions
   */
  async stopRecording() {
    try {
      await chrome.runtime.sendMessage({ type: 'STOP_RECORDING' });
      this.isRecording = false;
      this.updateUI();
    } catch (error) {
      console.error('Failed to stop recording:', error);
      this.showError('Failed to stop recording');
    }
  }

  /**
   * Clear all recorded data
   */
  async clearData() {
    try {
      await chrome.runtime.sendMessage({ type: 'CLEAR_DATA' });
      this.transcriptData = [];
      this.jsonData = [];
      this.actionCount = 0;
      this.updateUI();
      this.updateTranscriptDisplay();
    } catch (error) {
      console.error('Failed to clear data:', error);
      this.showError('Failed to clear data');
    }
  }

  /**
   * Update recording state from background script
   */
  updateRecordingState(isRecording) {
    this.isRecording = isRecording;
    this.updateUI();
  }

  /**
   * Update action count from background script
   */
  updateActionCount(count) {
    this.actionCount = count;
    this.elements.actionCount.textContent = `${count} actions`;
  }

  /**
   * Update transcript with new data from background script
   */
  updateTranscript(newData) {
    if (newData && newData.length > 0) {
      this.transcriptData = newData;
      this.updateTranscriptDisplay();
    }
  }

  /**
   * Append a single new action to the transcript display (for live updates)
   */
  appendNewAction(actionData) {
    if (!actionData || !actionData.text) return;

    // Add to our data array
    this.transcriptData.push(actionData);
    
    // Update action count
    this.actionCount = this.transcriptData.length;
    this.elements.actionCount.textContent = `${this.actionCount} actions`;

    // Get the transcript content container
    const content = this.elements.transcriptContent;
    
    // If this is the first item, replace empty state
    if (this.transcriptData.length === 1) {
      content.innerHTML = '';
    }

    // Create new transcript item element
    const newItem = document.createElement('div');
    newItem.className = 'transcript-item new-item';
    newItem.innerHTML = `
      <div class="transcript-timestamp">${this.formatTimestamp(actionData.timestamp)}</div>
      <div class="transcript-text">${this.escapeHtml(actionData.text)}</div>
    `;

    // Add to the container
    content.appendChild(newItem);

    // Smooth scroll to bottom
    this.smoothScrollToBottom(content);

    // Remove the 'new-item' class after animation
    setTimeout(() => {
      newItem.classList.remove('new-item');
    }, 500);

    // Keep only last 50 items to prevent memory issues
    if (this.transcriptData.length > 50) {
      this.transcriptData = this.transcriptData.slice(-50);
      // Remove old items from DOM
      const items = content.querySelectorAll('.transcript-item');
      if (items.length > 50) {
        for (let i = 0; i < items.length - 50; i++) {
          items[i].remove();
        }
      }
    }
  }

  /**
   * Update the transcript display in the popup
   */
  updateTranscriptDisplay() {
    const content = this.elements.transcriptContent;
    
    if (this.transcriptData.length === 0) {
      content.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">📝</div>
          <p>Start recording to see live transcript</p>
        </div>
      `;
      return;
    }

    // Show last 30 items to keep popup responsive
    const recentItems = this.transcriptData.slice(-30);
    
    content.innerHTML = recentItems.map(item => `
      <div class="transcript-item">
        <div class="transcript-timestamp">${this.formatTimestamp(item.timestamp)}</div>
        <div class="transcript-text">${this.escapeHtml(item.text)}</div>
      </div>
    `).join('');

    // Smooth scroll to bottom
    this.smoothScrollToBottom(content);
  }

  /**
   * Smooth scroll to bottom of transcript container
   */
  smoothScrollToBottom(container) {
    const scrollHeight = container.scrollHeight;
    const clientHeight = container.clientHeight;
    const maxScrollTop = scrollHeight - clientHeight;
    
    if (maxScrollTop > 0) {
      container.scrollTo({
        top: maxScrollTop,
        behavior: 'smooth'
      });
    }
  }

  /**
   * Update UI elements based on current state
   */
  updateUI() {
    // Update status indicator
    if (this.isRecording) {
      this.elements.statusDot.classList.add('recording');
      this.elements.statusText.textContent = 'Recording';
    } else {
      this.elements.statusDot.classList.remove('recording');
      this.elements.statusText.textContent = 'Not Recording';
    }

    // Update buttons
    this.elements.startBtn.disabled = this.isRecording;
    this.elements.stopBtn.disabled = !this.isRecording;
    
    // Update action count
    this.elements.actionCount.textContent = `${this.actionCount} actions`;
    
    // Update export buttons
    const hasData = this.transcriptData.length > 0;
    this.elements.exportTxtBtn.disabled = !hasData;
    this.elements.exportJsonBtn.disabled = !hasData;
  }

  /**
   * Export transcript as TXT file and store in MongoDB
   */
  async exportTranscript() {
    try {
      const response = await chrome.runtime.sendMessage({ type: 'GET_TRANSCRIPT' });
      const jsonResponse = await chrome.runtime.sendMessage({ type: 'GET_JSON_LOG' });
      
      if (response && response.data) {
        const transcriptText = this.formatTranscriptForExport(response.data);
        
        // Download file
        this.downloadFile(
          transcriptText,
          'user-actions-transcript.txt',
          'text/plain'
        );

        // Store transcript data
        await this.storeTranscript(response.data, jsonResponse.data);
      }
    } catch (error) {
      console.error('Failed to export transcript:', error);
      this.showError('Failed to export transcript');
    }
  }

  /**
   * Export JSON log as JSON file
   */
  async exportJson() {
    try {
      const response = await chrome.runtime.sendMessage({ type: 'GET_JSON_LOG' });
      if (response && response.data) {
        this.downloadFile(
          JSON.stringify(response.data, null, 2),
          'user-actions-log.json',
          'application/json'
        );
      }
    } catch (error) {
      console.error('Failed to export JSON:', error);
      this.showError('Failed to export JSON');
    }
  }

  /**
   * Format transcript data for export
   */
  formatTranscriptForExport(data) {
    const content = data.map((item, index) => {
      return `${index + 1}. ${item.text}`;
    }).join('\n\n');
    
    return content;
  }

  /**
   * Download file with given content and filename
   */
  downloadFile(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    
    URL.revokeObjectURL(url);
  }

  /**
   * Format timestamp for display
   */
  formatTimestamp(timestamp) {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('en-US', { 
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      fractionalSecondDigits: 3
    });
  }

  /**
   * Escape HTML characters to prevent XSS
   */
  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  /**
   * Store transcript data
   */
  async storeTranscript(transcriptData, jsonData) {
    try {
      // Get current tab URL
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      const url = tab ? tab.url : 'unknown';

      // Generate session ID
      const sessionId = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

      // Format actions for storage
      const actions = transcriptData.map((item, index) => ({
        number: index + 1,
        text: item.text
      }));

      const payload = {
        sessionId,
        url,
        transcript: this.formatTranscriptForExport(transcriptData),
        actions,
        totalActions: transcriptData.length,
        jsonData
      };

      // Try localhost first, then 127.0.0.1 as fallback
      let response;
      try {
        response = await fetch('http://localhost:3000/api/actions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload)
        });
      } catch (localhostError) {
        console.log('Localhost failed, trying 127.0.0.1...');
        response = await fetch('http://127.0.0.1:3000/api/actions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload)
        });
      }

      if (response.ok) {
        const result = await response.json();
        console.log('Successfully stored transcript:', result);
        this.showSuccess(`Transcript stored successfully! Session: ${sessionId}`);
      } else {
        const errorText = await response.text();
        throw new Error(`Server error: ${response.status} - ${errorText}`);
      }

    } catch (error) {
      console.error('Failed to store transcript:', error);
      this.showError(`Failed to store transcript: ${error.message}`);
    }
  }

  /**
   * Show success message to user
   */
  showSuccess(message) {
    // Simple success display
    console.log('Success:', message);
    alert(`Success: ${message}`);
  }

  /**
   * Show error message to user
   */
  showError(message) {
    // Simple error display - could be enhanced with a proper notification system
    console.error('Error:', message);
    alert(`Error: ${message}`);
  }

  /**
   * Save Gemini API key to chrome storage
   */
  async saveApiKey() {
    const apiKey = this.elements.geminiApiKey.value.trim();
    if (!apiKey) {
      this.showError('Please enter a valid API key');
      return;
    }

    try {
      await chrome.storage.local.set({ geminiApiKey: apiKey });
      this.showSuccess('API key saved successfully!');
      this.elements.geminiApiKey.value = '';
      this.updateConvertButton();
    } catch (error) {
      console.error('Failed to save API key:', error);
      this.showError('Failed to save API key');
    }
  }

  /**
   * Load API key from chrome storage
   */
  async loadApiKey() {
    try {
      const result = await chrome.storage.local.get(['geminiApiKey']);
      if (result.geminiApiKey) {
        this.apiKey = result.geminiApiKey;
        this.updateConvertButton();
      }
    } catch (error) {
      console.error('Failed to load API key:', error);
    }
  }

  /**
   * Update convert button state
   */
  updateConvertButton() {
    const hasApiKey = !!this.apiKey;
    const hasData = this.transcriptData.length > 0;
    this.elements.convertBtn.disabled = !hasApiKey || !hasData;
  }

  /**
   * Convert transcript to Playwright code using Gemini API
   */
  async convertToPlaywright() {
    if (!this.apiKey) {
      this.showError('Please enter and save your Gemini API key first');
      return;
    }

    if (this.transcriptData.length === 0) {
      this.showError('No actions recorded yet. Start recording first.');
      return;
    }

    try {
      this.showLoading();
      
      const transcriptText = this.formatTranscriptForExport(this.transcriptData);
      const prompt = this.createPlaywrightPrompt(transcriptText);
      
      const response = await this.callGeminiAPI(prompt);
      
      if (response) {
        this.displayPlaywrightCode(response);
        this.showSuccess('Successfully converted to Playwright code!');
      }
    } catch (error) {
      console.error('Failed to convert to Playwright:', error);
      this.showError(`Conversion failed: ${error.message}`);
      this.hideLoading();
    }
  }

  /**
   * Create prompt for Gemini API
   */
  createPlaywrightPrompt(transcriptText) {
    return `Convert the following user action transcript into Playwright JavaScript test code. 

Requirements:
- Use modern Playwright syntax with async/await
- Include proper selectors (prefer data-testid, then id, then CSS selectors)
- Add appropriate waits and assertions
- Make the code robust and maintainable
- Include comments explaining each step
- Use page.goto() for navigation
- Use page.click() for clicks
- Use page.fill() for input
- Use page.waitForSelector() for waiting
- Use expect() for assertions

Transcript:
${transcriptText}

Generate clean, executable Playwright test code:`;
  }

  /**
   * Call Gemini API
   */
  async callGeminiAPI(prompt) {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${this.apiKey}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: [{
          parts: [{
            text: prompt
          }]
        }]
      })
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(`API Error: ${errorData.error?.message || 'Unknown error'}`);
    }

    const data = await response.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text || 'No response generated';
  }

  /**
   * Display Playwright code in the output area
   */
  displayPlaywrightCode(code) {
    this.elements.conversionOutput.innerHTML = `
      <div class="code-block">${this.escapeHtml(code)}</div>
    `;
    this.elements.copyCodeBtn.disabled = false;
    this.hideLoading();
  }

  /**
   * Show loading state
   */
  showLoading() {
    this.elements.conversionOutput.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">🤖</div>
        <p>Converting to Playwright code...</p>
      </div>
    `;
    this.elements.conversionOutput.classList.add('loading');
    this.elements.convertBtn.disabled = true;
  }

  /**
   * Hide loading state
   */
  hideLoading() {
    this.elements.conversionOutput.classList.remove('loading');
    this.elements.convertBtn.disabled = false;
  }

  /**
   * Copy generated code to clipboard
   */
  async copyCode() {
    const codeElement = this.elements.conversionOutput.querySelector('.code-block');
    if (codeElement) {
      try {
        await navigator.clipboard.writeText(codeElement.textContent);
        this.showSuccess('Code copied to clipboard!');
      } catch (error) {
        console.error('Failed to copy code:', error);
        this.showError('Failed to copy code to clipboard');
      }
    }
  }
}

// Initialize popup controller when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  new PopupController();
});
