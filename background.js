/**
 * Background script for User Action Recorder Chrome Extension
 * Manages recording state, data storage, and communication between popup and content scripts
 */

class BackgroundController {
  constructor() {
    this.isRecording = false;
    this.currentTabId = null;
    this.transcriptData = [];
    this.jsonData = [];
    this.recordingStartTime = null;
    
    this.setupMessageListener();
    this.setupTabListener();
  }

  /**
   * Set up message listener for communication with popup and content scripts
   */
  setupMessageListener() {
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      this.handleMessage(message, sender, sendResponse);
      return true; // Keep message channel open for async responses
    });
  }

  /**
   * Set up tab listeners to stop recording when user navigates to new tab or closes tabs
   */
  setupTabListener() {
    // Stop recording when user switches to a different tab
    chrome.tabs.onActivated.addListener((activeInfo) => {
      if (this.isRecording && this.currentTabId && activeInfo.tabId !== this.currentTabId) {
        console.log(`Tab switched from ${this.currentTabId} to ${activeInfo.tabId}, stopping recording`);
        this.stopRecording();
      }
    });

    // Stop recording when the current tab is closed
    chrome.tabs.onRemoved.addListener((tabId, removeInfo) => {
      if (this.isRecording && this.currentTabId === tabId) {
        console.log(`Current recording tab ${tabId} was closed, stopping recording`);
        this.stopRecording();
      }
    });

    // Continue recording on same tab navigation (page refresh, URL change)
    chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
      if (this.isRecording && this.currentTabId === tabId && changeInfo.status === 'loading') {
        console.log('Tab navigation detected, continuing recording');
      }
    });
  }

  /**
   * Handle incoming messages from popup and content scripts
   */
  async handleMessage(message, sender, sendResponse) {
    try {
      switch (message.type) {
        case 'START_RECORDING':
          await this.startRecording(message.tabId, message.url);
          sendResponse({ success: true });
          break;

        case 'STOP_RECORDING':
          this.stopRecording();
          sendResponse({ success: true });
          break;

        case 'CLEAR_DATA':
          this.clearData();
          sendResponse({ success: true });
          break;

        case 'GET_STATE':
          sendResponse({
            isRecording: this.isRecording,
            actionCount: this.transcriptData.length,
            transcriptData: this.transcriptData,
            jsonData: this.jsonData
          });
          break;

        case 'GET_TRANSCRIPT':
          sendResponse({ data: this.transcriptData });
          break;

        case 'GET_JSON_LOG':
          sendResponse({ data: this.jsonData });
          break;

        case 'RECORD_ACTION':
          this.recordAction(message.data);
          sendResponse({ success: true });
          break;

        default:
          console.warn('Unknown message type:', message.type);
          sendResponse({ success: false, error: 'Unknown message type' });
      }
    } catch (error) {
      console.error('Error handling message:', error);
      sendResponse({ success: false, error: error.message });
    }
  }

  /**
   * Start recording user actions
   */
  async startRecording(tabId, url) {
    if (this.isRecording) {
      console.log('Already recording, ignoring start request');
      return;
    }

    this.isRecording = true;
    this.currentTabId = tabId;
    this.recordingStartTime = Date.now();
    
    // Clear previous data
    this.transcriptData = [];
    this.jsonData = [];

    console.log(`Started recording on tab ${tabId}: ${url}`);

    // Notify popup of state change
    this.notifyPopup('RECORDING_STATE_CHANGE', { isRecording: true });
    this.notifyPopup('ACTION_COUNT_UPDATE', { count: 0 });

    // Tell the content script in this tab to start recording
    try {
      chrome.tabs.sendMessage(tabId, { type: 'START_RECORDING' }, () => {
        void chrome.runtime.lastError;
      });
    } catch (_) {}
  }

  /**
   * Stop recording user actions and clean up all listeners
   */
  stopRecording() {
    if (!this.isRecording) {
      console.log('Not recording, ignoring stop request');
      return;
    }

    const tabId = this.currentTabId;
    const recordingDuration = this.recordingStartTime ? Date.now() - this.recordingStartTime : 0;
    
    // Clear recording state
    this.isRecording = false;
    this.currentTabId = null;
    this.recordingStartTime = null;

    console.log(`Stopped recording on tab ${tabId}. Duration: ${Math.round(recordingDuration / 1000)}s, Actions: ${this.transcriptData.length}`);

    // Notify popup of state change
    this.notifyPopup('RECORDING_STATE_CHANGE', { isRecording: false });

    // Tell the content script in the previous tab to stop recording
    if (tabId) {
      try {
        chrome.tabs.sendMessage(tabId, { type: 'STOP_RECORDING' }, () => {
          void chrome.runtime.lastError;
        });
        console.log(`Sent STOP_RECORDING message to tab ${tabId}`);
      } catch (error) {
        console.log(`Failed to send STOP_RECORDING to tab ${tabId}:`, error.message);
      }
    }

    // Log final statistics
    if (this.transcriptData.length > 0) {
      console.log(`Recording session completed: ${this.transcriptData.length} actions recorded`);
      console.log('Final transcript:', this.transcriptData.map(item => item.text).join(' | '));
    }
  }

  /**
   * Clear all recorded data
   */
  clearData() {
    this.transcriptData = [];
    this.jsonData = [];
    
    console.log('Cleared all recorded data');

    // Notify popup of updates
    this.notifyPopup('ACTION_COUNT_UPDATE', { count: 0 });
    this.notifyPopup('TRANSCRIPT_UPDATE', []);
  }

  /**
   * Force stop recording and clean up all resources
   * Used when extension is unloaded or errors occur
   */
  forceStopRecording() {
    if (this.isRecording) {
      console.log('Force stopping recording due to cleanup');
      this.stopRecording();
    }
    
    // Clear all data
    this.clearData();
    
    // Reset all state
    this.isRecording = false;
    this.currentTabId = null;
    this.recordingStartTime = null;
    
    console.log('Force cleanup completed');
  }

  /**
   * Record a new user action
   */
  recordAction(actionData) {
    if (!this.isRecording) {
      return;
    }

    // Add timestamp if not provided
    if (!actionData.timestamp) {
      actionData.timestamp = Date.now();
    }

    // Add session info
    actionData.sessionId = this.generateSessionId();
    actionData.recordingTime = actionData.timestamp - this.recordingStartTime;

    // Store JSON always
    this.jsonData.push(actionData);
    
    // Only append to transcript if non-noisy text is produced
    const transcriptText = actionData.transcript || this.generateTranscript(actionData);
    if (transcriptText) {
      const newTranscriptItem = {
        timestamp: actionData.timestamp,
        text: transcriptText
      };
      this.transcriptData.push(newTranscriptItem);

      // Send individual action update for live display
      this.notifyPopup('NEW_ACTION', newTranscriptItem);
    }

    console.log('Recorded action:', actionData.type, actionData.transcript);

    // Notify popup and dashboard of updates
    this.notifyPopup('TRANSCRIPT_UPDATE', this.transcriptData);
    this.notifyPopup('JSON_UPDATE', this.jsonData);
    this.notifyPopup('ACTION_COUNT_UPDATE', { count: this.transcriptData.length });
  }

  /**
   * Generate a session ID for tracking
   */
  generateSessionId() {
    return `session_${this.recordingStartTime}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Generate human-readable transcript from action data
   */
  generateTranscript(actionData) {
    switch (actionData.type) {
      case 'click':
        return this.generateClickDescription(actionData);
      
      case 'input':
        return this.generateInputDescription(actionData);
      
      case 'navigation':
        return this.generateNavigationDescription(actionData);
      
      case 'scroll':
        return this.generateScrollDescription(actionData);
      
      case 'network_request':
        return this.generateNetworkDescription(actionData);
      
      case 'performance': {
        if (actionData.metric === 'navigation_timing' && actionData.data) {
          const d = actionData.data;
          return `Page loaded successfully - DOM became interactive in ${Math.round(d.domContentLoaded)}ms, fully loaded in ${Math.round(d.loadComplete)}ms`;
        }
        if (typeof actionData.value === 'number') {
          const metric = actionData.metric.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
          return `System performance: ${metric} completed in ${Math.round(actionData.value)}ms`;
        }
        return null;
      }
      
      case 'dom_change':
        // Filter out all DOM changes from transcript - too noisy, keep in JSON only
        return null;
      
      case 'long_task':
        return `System performance issue: Main thread was blocked for ${actionData.duration}ms, potentially causing UI lag`;
      
      case 'javascript_error': {
        const msg = actionData.message || 'JavaScript error';
        const loc = actionData.filename ? ` in ${actionData.filename}${actionData.lineno ? ` at line ${actionData.lineno}` : ''}` : '';
        return `System error occurred: ${msg}${loc}`;
      }
      
      case 'promise_rejection':
        return `System error: Unhandled promise rejection - ${String(actionData.reason || 'unknown reason')}`;
      
      // Noisy advanced signals: keep in JSON only
      case 'resource_timing':
      case 'user_timing':
      case 'element_visibility':
      case 'page_visibility':
      case 'focus':
        return null;
        
      default:
        return `User performed action: ${actionData.type}`;
    }
  }

  /**
   * Generate descriptive click action text optimized for LLM understanding
   */
  generateClickDescription(actionData) {
    const element = actionData.element;
    if (!element) return 'User clicked on an element';

    let description = 'User clicked on ';
    
    // Prioritize meaningful identifiers for better LLM understanding
    if (element.attributes?.ariaLabel) {
      description += `the "${element.attributes.ariaLabel}" button`;
    } else if (element.attributes?.title) {
      description += `the "${element.attributes.title}" element`;
    } else if (element.attributes?.dataTestId) {
      description += `the element with test ID "${element.attributes.dataTestId}"`;
    } else if (element.attributes?.role) {
      description += `the ${element.attributes.role} element`;
    } else if (element.id && !element.id.includes('react') && !element.id.includes('generated')) {
      description += `the ${element.tagName?.toLowerCase() || 'element'} with ID "${element.id}"`;
    } else if (element.textContent && element.textContent.trim().length > 0 && element.textContent.trim().length < 50) {
      const text = element.textContent.trim();
      description += `the "${text}" ${element.tagName?.toLowerCase() || 'element'}`;
    } else if (element.className && !element.className.includes('react')) {
      const cleanClass = element.className.split(' ').find(cls => 
        cls.length > 3 && !cls.includes('react') && !cls.includes('css') && !cls.includes('sc-')
      );
      if (cleanClass) {
        description += `the ${element.tagName?.toLowerCase() || 'element'} with class "${cleanClass}"`;
      } else {
        description += `the ${element.tagName?.toLowerCase() || 'element'}`;
      }
    } else {
      description += `the ${element.tagName?.toLowerCase() || 'element'}`;
    }

    // Add context about the element's purpose if available
    if (element.attributes?.type === 'submit') {
      description += ' (submit button)';
    } else if (element.attributes?.type === 'button') {
      description += ' (button)';
    } else if (element.tagName?.toLowerCase() === 'a') {
      description += ' (link)';
    } else if (element.tagName?.toLowerCase() === 'input') {
      description += ' (input field)';
    }

    return description;
  }

  /**
   * Generate descriptive input action text optimized for LLM understanding
   */
  generateInputDescription(actionData) {
    const element = actionData.element;
    const value = actionData.value;
    
    let description = 'User entered text';
    
    // Identify the input field with better context
    if (element?.attributes?.placeholder) {
      description += ` in the "${element.attributes.placeholder}" field`;
    } else if (element?.attributes?.ariaLabel) {
      description += ` in the "${element.attributes.ariaLabel}" field`;
    } else if (element?.attributes?.name) {
      description += ` in the "${element.attributes.name}" field`;
    } else if (element?.attributes?.dataTestId) {
      description += ` in the field with test ID "${element.attributes.dataTestId}"`;
    } else if (element?.id && !element.id.includes('react') && !element.id.includes('generated')) {
      description += ` in the field with ID "${element.id}"`;
    } else if (element?.tagName?.toLowerCase() === 'textarea') {
      description += ' in the text area';
    } else if (element?.attributes?.type) {
      description += ` in the ${element.attributes.type} field`;
    } else {
      description += ' in the input field';
    }
    
    // Add the entered value with better formatting
    if (value && value.length > 0) {
      if (value.length <= 30) {
        description += `: "${value}"`;
      } else {
        description += `: "${value.substring(0, 30)}..."`;
      }
    } else {
      description += ' (cleared the field)';
    }
    
    return description;
  }

  /**
   * Generate descriptive navigation action text optimized for LLM understanding
   */
  generateNavigationDescription(actionData) {
    if (actionData.type === 'initial_load') {
      return 'User loaded the page and it became ready for interaction';
    } else if (actionData.type === 'beforeunload') {
      return 'User navigated away from the page';
    } else if (actionData.url) {
      const url = new URL(actionData.url);
      const domain = url.hostname;
      const path = url.pathname;
      
      if (path === '/' || path === '') {
        return `User navigated to the ${domain} homepage`;
      } else {
        const pathParts = path.split('/').filter(p => p.length > 0);
        const pageName = pathParts.pop() || 'page';
        const section = pathParts.length > 0 ? ` in the ${pathParts.join('/')} section` : '';
        return `User navigated to the ${pageName} page${section} on ${domain}`;
      }
    }
    
    return 'User performed page navigation';
  }

  /**
   * Generate descriptive scroll action text optimized for LLM understanding
   */
  generateScrollDescription(actionData) {
    const x = Math.round(actionData.scrollX || 0);
    const y = Math.round(actionData.scrollY || 0);
    
    if (x === 0 && y === 0) {
      return 'User scrolled to the top of the page';
    } else if (y > 500) {
      return `User scrolled down significantly to position ${y}px from the top`;
    } else if (y > 100) {
      return `User scrolled down to position ${y}px from the top`;
    } else if (y > 0) {
      return `User scrolled slightly down to position ${y}px from the top`;
    } else {
      return `User scrolled to position (${x}, ${y})`;
    }
  }

  /**
   * Generate descriptive network action text optimized for LLM understanding
   */
  generateNetworkDescription(actionData) {
    const method = actionData.method || 'GET';
    const status = actionData.status;
    const url = actionData.url;
    
    if (url) {
      const urlObj = new URL(url);
      const endpoint = urlObj.pathname.split('/').pop() || 'endpoint';
      const domain = urlObj.hostname;
      
      if (status >= 200 && status < 300) {
        return `System successfully loaded ${endpoint} data from ${domain}`;
      } else if (status >= 400) {
        return `System failed to load ${endpoint} data from ${domain} (Error ${status})`;
      } else {
        return `System requested ${endpoint} data from ${domain}`;
      }
    }
    
    return `System made a ${method} network request (Status: ${status})`;
  }

  /**
   * Notify popup of updates (if popup is open)
   */
  notifyPopup(type, data) {
    // Try to send message to popup; ignore errors if popup is closed
    try {
      chrome.runtime.sendMessage({ type, data }, () => {
        // Accessing lastError consumes it; no-op otherwise
        void chrome.runtime.lastError;
      });
    } catch (e) {
      // Swallow any unexpected exceptions
    }
  }

  /**
   * Get current recording statistics
   */
  getStats() {
    return {
      isRecording: this.isRecording,
      currentTabId: this.currentTabId,
      actionCount: this.transcriptData.length,
      recordingDuration: this.recordingStartTime ? Date.now() - this.recordingStartTime : 0,
      dataSize: {
        transcript: JSON.stringify(this.transcriptData).length,
        json: JSON.stringify(this.jsonData).length
      }
    };
  }
}

// Initialize background controller
const backgroundController = new BackgroundController();

// Add cleanup listeners for extension lifecycle events
chrome.runtime.onSuspend.addListener(() => {
  console.log('Extension is being suspended, cleaning up...');
  backgroundController.forceStopRecording();
});

chrome.runtime.onStartup.addListener(() => {
  console.log('Extension started up');
});

// Handle uncaught errors
self.addEventListener('error', (event) => {
  console.error('Background script error:', event.error);
  backgroundController.forceStopRecording();
});

self.addEventListener('unhandledrejection', (event) => {
  console.error('Background script unhandled promise rejection:', event.reason);
  backgroundController.forceStopRecording();
});

// Export for debugging (available in chrome://extensions)
if (typeof globalThis !== 'undefined') {
  globalThis.backgroundController = backgroundController;
}
