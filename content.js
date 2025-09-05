/**
 * Content script for User Action Recorder Chrome Extension
 * Records user interactions, DOM changes, and performance metrics in the current tab
 */

class ContentRecorder {
  constructor() {
    this.isRecording = false;
    this.observers = new Map();
    this.eventListeners = new Map();
    this.performanceObserver = null;
    this.mutationObserver = null;
    this.networkRequests = new Map();
    
    this.setupMessageListener();
    this.initializeRecorder();
  }

  /**
   * Set up message listener for communication with background script
   */
  setupMessageListener() {
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      if (message.type === 'START_RECORDING') {
        this.startRecording();
        sendResponse({ success: true });
      } else if (message.type === 'STOP_RECORDING') {
        this.stopRecording();
        sendResponse({ success: true });
      }
    });
  }

  /**
   * Initialize the recorder with all necessary observers and listeners
   */
  initializeRecorder() {
    // Wait for DOM to be ready
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => this.setupRecording());
    } else {
      this.setupRecording();
    }
  }

  /**
   * Set up all recording mechanisms
   */
  setupRecording() {
    this.setupUserInteractionListeners();
    this.setupDOMObservers();
    this.setupPerformanceObservers();
    this.setupNetworkObservers();
    this.setupNavigationListeners();
  }

  /**
   * Start recording user actions
   */
  startRecording() {
    if (this.isRecording) {
      return;
    }

    this.isRecording = true;
    console.log('Content script: Started recording user actions');
    
    // Record initial page state
    this.recordInitialState();
  }

  /**
   * Stop recording user actions
   */
  stopRecording() {
    if (!this.isRecording) {
      return;
    }

    this.isRecording = false;
    console.log('Content script: Stopped recording user actions');
    
    // Clean up observers and listeners
    this.cleanup();
  }

  /**
   * Set up user interaction event listeners
   */
  setupUserInteractionListeners() {
    // Click events
    this.addEventListener('click', (event) => {
      this.recordClick(event);
    }, true);

    // Input events
    this.addEventListener('input', (event) => {
      this.recordInput(event);
    }, true);

    // Focus events
    this.addEventListener('focus', (event) => {
      this.recordFocus(event);
    }, true);

    // Scroll events (throttled)
    let scrollTimeout;
    this.addEventListener('scroll', (event) => {
      clearTimeout(scrollTimeout);
      scrollTimeout = setTimeout(() => {
        this.recordScroll(event);
      }, 100);
    }, true);

    // Keyboard events
    this.addEventListener('keydown', (event) => {
      this.recordKeydown(event);
    }, true);
  }

  /**
   * Set up DOM mutation observers
   */
  setupDOMObservers() {
    this.mutationObserver = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        this.recordDOMChange(mutation);
      });
    });

    this.mutationObserver.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeOldValue: true,
      characterData: true,
      characterDataOldValue: true
    });
  }

  /**
   * Set up performance observers
   */
  setupPerformanceObservers() {
    if ('PerformanceObserver' in window) {
      try {
        // Long task observer
        this.performanceObserver = new PerformanceObserver((list) => {
          list.getEntries().forEach((entry) => {
            if (entry.entryType === 'longtask' && entry.duration > 50) {
              this.recordLongTask(entry);
            } else if (entry.entryType === 'resource') {
              this.recordResourceTiming(entry);
            } else if (entry.entryType === 'measure') {
              this.recordUserTiming(entry);
            }
          });
        });
        
        // Observe multiple entry types
        this.performanceObserver.observe({ 
          entryTypes: ['longtask', 'resource', 'measure', 'navigation'] 
        });
      } catch (error) {
        console.warn('Performance observer not fully supported:', error);
      }
    }

    // Navigation timing
    window.addEventListener('load', () => {
      setTimeout(() => {
        this.recordNavigationTiming();
      }, 1000);
    });

    // Web Vitals
    this.setupWebVitals();
  }

  /**
   * Set up network request observers
   */
  setupNetworkObservers() {
    // Override fetch
    const originalFetch = window.fetch;
    window.fetch = (...args) => {
      const startTime = performance.now();
      return originalFetch.apply(this, args).then((response) => {
        const endTime = performance.now();
        this.recordNetworkRequest({
          type: 'fetch',
          url: args[0],
          method: 'GET',
          status: response.status,
          duration: endTime - startTime,
          timestamp: Date.now()
        });
        return response;
      }).catch((error) => {
        const endTime = performance.now();
        this.recordNetworkRequest({
          type: 'fetch',
          url: args[0],
          method: 'GET',
          status: 0,
          error: error.message,
          duration: endTime - startTime,
          timestamp: Date.now()
        });
        throw error;
      });
    };

    // Override XMLHttpRequest
    const originalXHROpen = XMLHttpRequest.prototype.open;
    const originalXHRSend = XMLHttpRequest.prototype.send;

    XMLHttpRequest.prototype.open = function(method, url, ...args) {
      this._method = method;
      this._url = url;
      this._startTime = performance.now();
      return originalXHROpen.apply(this, [method, url, ...args]);
    };

    XMLHttpRequest.prototype.send = function(...args) {
      const xhr = this;
      xhr.addEventListener('loadend', () => {
        const endTime = performance.now();
        this.recordNetworkRequest({
          type: 'xhr',
          url: xhr._url,
          method: xhr._method,
          status: xhr.status,
          duration: endTime - xhr._startTime,
          timestamp: Date.now()
        });
      });
      return originalXHRSend.apply(this, args);
    };
  }

  /**
   * Set up navigation event listeners
   */
  setupNavigationListeners() {
    // Page unload
    window.addEventListener('beforeunload', () => {
      this.recordNavigation({
        type: 'beforeunload',
        url: window.location.href,
        timestamp: Date.now()
      });
    });

    // Hash change
    window.addEventListener('hashchange', () => {
      this.recordNavigation({
        type: 'hashchange',
        url: window.location.href,
        timestamp: Date.now()
      });
    });

    // Popstate (back/forward)
    window.addEventListener('popstate', () => {
      this.recordNavigation({
        type: 'popstate',
        url: window.location.href,
        timestamp: Date.now()
      });
    });
  }

  /**
   * Record initial page state
   */
  recordInitialState() {
    this.recordNavigation({
      type: 'initial_load',
      url: window.location.href,
      title: document.title,
      timestamp: Date.now()
    });
  }

  /**
   * Record click events
   */
  recordClick(event) {
    if (!this.isRecording) return;

    const element = event.target;
    const actionData = {
      type: 'click',
      timestamp: Date.now(),
      element: this.getElementInfo(element),
      coordinates: {
        x: event.clientX,
        y: event.clientY,
        pageX: event.pageX,
        pageY: event.pageY
      },
      button: event.button,
      ctrlKey: event.ctrlKey,
      shiftKey: event.shiftKey,
      altKey: event.altKey,
      metaKey: event.metaKey
    };

    this.sendAction(actionData);
  }

  /**
   * Record input events
   */
  recordInput(event) {
    if (!this.isRecording) return;

    const element = event.target;
    const actionData = {
      type: 'input',
      timestamp: Date.now(),
      element: this.getElementInfo(element),
      value: element.value,
      inputType: event.inputType,
      data: event.data
    };

    this.sendAction(actionData);
  }

  /**
   * Record focus events
   */
  recordFocus(event) {
    if (!this.isRecording) return;

    const element = event.target;
    const actionData = {
      type: 'focus',
      timestamp: Date.now(),
      element: this.getElementInfo(element)
    };

    this.sendAction(actionData);
  }

  /**
   * Record scroll events
   */
  recordScroll(event) {
    if (!this.isRecording) return;

    const actionData = {
      type: 'scroll',
      timestamp: Date.now(),
      scrollX: window.scrollX,
      scrollY: window.scrollY,
      element: this.getElementInfo(event.target)
    };

    this.sendAction(actionData);
  }

  /**
   * Record keyboard events
   */
  recordKeydown(event) {
    if (!this.isRecording) return;

    // Only record significant keys
    const significantKeys = ['Enter', 'Escape', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
    if (!significantKeys.includes(event.key) && event.key.length === 1) {
      return; // Skip regular character keys
    }

    const element = event.target;
    const actionData = {
      type: 'keydown',
      timestamp: Date.now(),
      element: this.getElementInfo(element),
      key: event.key,
      code: event.code,
      ctrlKey: event.ctrlKey,
      shiftKey: event.shiftKey,
      altKey: event.altKey,
      metaKey: event.metaKey
    };

    this.sendAction(actionData);
  }

  /**
   * Record DOM changes
   */
  recordDOMChange(mutation) {
    if (!this.isRecording) return;

    const actionData = {
      type: 'dom_change',
      timestamp: Date.now(),
      changeType: mutation.type,
      target: this.getElementInfo(mutation.target),
      addedNodes: Array.from(mutation.addedNodes).map(node => this.getNodeInfo(node)),
      removedNodes: Array.from(mutation.removedNodes).map(node => this.getNodeInfo(node)),
      attributeName: mutation.attributeName,
      oldValue: mutation.oldValue
    };

    this.sendAction(actionData);
  }

  /**
   * Record long tasks
   */
  recordLongTask(entry) {
    if (!this.isRecording) return;

    const actionData = {
      type: 'long_task',
      timestamp: Date.now(),
      duration: entry.duration,
      startTime: entry.startTime,
      name: entry.name
    };

    this.sendAction(actionData);
  }

  /**
   * Record resource timing
   */
  recordResourceTiming(entry) {
    if (!this.isRecording) return;

    const actionData = {
      type: 'resource_timing',
      timestamp: Date.now(),
      name: entry.name,
      entryType: entry.entryType,
      startTime: entry.startTime,
      duration: entry.duration,
      initiatorType: entry.initiatorType,
      transferSize: entry.transferSize,
      encodedBodySize: entry.encodedBodySize,
      decodedBodySize: entry.decodedBodySize,
      responseEnd: entry.responseEnd,
      responseStart: entry.responseStart,
      requestStart: entry.requestStart,
      connectStart: entry.connectStart,
      connectEnd: entry.connectEnd,
      domainLookupStart: entry.domainLookupStart,
      domainLookupEnd: entry.domainLookupEnd
    };

    this.sendAction(actionData);
  }

  /**
   * Record user timing marks and measures
   */
  recordUserTiming(entry) {
    if (!this.isRecording) return;

    const actionData = {
      type: 'user_timing',
      timestamp: Date.now(),
      name: entry.name,
      entryType: entry.entryType,
      startTime: entry.startTime,
      duration: entry.duration
    };

    this.sendAction(actionData);
  }

  /**
   * Set up Web Vitals monitoring
   */
  setupWebVitals() {
    // First Contentful Paint
    if ('PerformanceObserver' in window) {
      try {
        const fcpObserver = new PerformanceObserver((list) => {
          list.getEntries().forEach((entry) => {
            if (entry.name === 'first-contentful-paint') {
              this.recordWebVital('FCP', entry.startTime);
            }
          });
        });
        fcpObserver.observe({ entryTypes: ['paint'] });
      } catch (error) {
        console.warn('FCP observer not supported:', error);
      }

      // Largest Contentful Paint
      try {
        const lcpObserver = new PerformanceObserver((list) => {
          const entries = list.getEntries();
          const lastEntry = entries[entries.length - 1];
          this.recordWebVital('LCP', lastEntry.startTime);
        });
        lcpObserver.observe({ entryTypes: ['largest-contentful-paint'] });
      } catch (error) {
        console.warn('LCP observer not supported:', error);
      }

      // First Input Delay
      try {
        const fidObserver = new PerformanceObserver((list) => {
          list.getEntries().forEach((entry) => {
            this.recordWebVital('FID', entry.processingStart - entry.startTime);
          });
        });
        fidObserver.observe({ entryTypes: ['first-input'] });
      } catch (error) {
        console.warn('FID observer not supported:', error);
      }

      // Cumulative Layout Shift
      try {
        let clsValue = 0;
        const clsObserver = new PerformanceObserver((list) => {
          list.getEntries().forEach((entry) => {
            if (!entry.hadRecentInput) {
              clsValue += entry.value;
            }
          });
          this.recordWebVital('CLS', clsValue);
        });
        clsObserver.observe({ entryTypes: ['layout-shift'] });
      } catch (error) {
        console.warn('CLS observer not supported:', error);
      }
    }
  }

  /**
   * Record Web Vital metrics
   */
  recordWebVital(name, value) {
    if (!this.isRecording) return;

    const actionData = {
      type: 'web_vital',
      timestamp: Date.now(),
      metric: name,
      value: value
    };

    this.sendAction(actionData);
  }

  /**
   * Record navigation timing
   */
  recordNavigationTiming() {
    if (!this.isRecording) return;

    const timing = performance.timing;
    const navigation = performance.getEntriesByType('navigation')[0];

    if (navigation) {
      const actionData = {
        type: 'performance',
        timestamp: Date.now(),
        metric: 'navigation_timing',
        data: {
          domContentLoaded: timing.domContentLoadedEventEnd - timing.navigationStart,
          loadComplete: timing.loadEventEnd - timing.navigationStart,
          firstPaint: navigation.firstPaint || 0,
          firstContentfulPaint: navigation.firstContentfulPaint || 0,
          largestContentfulPaint: navigation.largestContentfulPaint || 0
        }
      };

      this.sendAction(actionData);
    }
  }

  /**
   * Record network requests
   */
  recordNetworkRequest(requestData) {
    if (!this.isRecording) return;

    const actionData = {
      type: 'network_request',
      timestamp: Date.now(),
      ...requestData
    };

    this.sendAction(actionData);
  }

  /**
   * Record navigation events
   */
  recordNavigation(navigationData) {
    if (!this.isRecording) return;

    const actionData = {
      type: 'navigation',
      timestamp: Date.now(),
      ...navigationData
    };

    this.sendAction(actionData);
  }

  /**
   * Get comprehensive element information
   */
  getElementInfo(element) {
    if (!element || element.nodeType !== Node.ELEMENT_NODE) {
      return null;
    }

    return {
      tagName: element.tagName,
      id: element.id,
      className: element.className,
      textContent: element.textContent?.substring(0, 100),
      attributes: this.getElementAttributes(element),
      selector: this.generateSelector(element),
      xpath: this.generateXPath(element),
      boundingRect: element.getBoundingClientRect(),
      computedStyle: this.getComputedStyleInfo(element)
    };
  }

  /**
   * Get element attributes
   */
  getElementAttributes(element) {
    const attributes = {};
    for (const attr of element.attributes) {
      attributes[attr.name] = attr.value;
    }
    return attributes;
  }

  /**
   * Get computed style information
   */
  getComputedStyleInfo(element) {
    const computed = window.getComputedStyle(element);
    return {
      display: computed.display,
      visibility: computed.visibility,
      position: computed.position,
      zIndex: computed.zIndex,
      color: computed.color,
      backgroundColor: computed.backgroundColor,
      fontSize: computed.fontSize,
      fontWeight: computed.fontWeight
    };
  }

  /**
   * Get node information
   */
  getNodeInfo(node) {
    if (node.nodeType === Node.ELEMENT_NODE) {
      return {
        type: 'element',
        tagName: node.tagName,
        id: node.id,
        className: node.className
      };
    } else if (node.nodeType === Node.TEXT_NODE) {
      return {
        type: 'text',
        textContent: node.textContent?.substring(0, 50)
      };
    }
    return { type: 'unknown' };
  }

  /**
   * Generate CSS selector for element
   */
  generateSelector(element) {
    if (!element || element === document.documentElement) {
      return 'html';
    }

    const path = [];
    let current = element;

    while (current && current !== document.documentElement) {
      let selector = current.tagName.toLowerCase();
      
      if (current.id) {
        selector += `#${current.id}`;
        path.unshift(selector);
        break;
      } else {
        let sibling = current;
        let nth = 1;
        while (sibling = sibling.previousElementSibling) {
          if (sibling.tagName.toLowerCase() === selector) nth++;
        }
        if (nth !== 1) selector += `:nth-of-type(${nth})`;
      }
      path.unshift(selector);
      current = current.parentElement;
    }

    return path.join(' > ');
  }

  /**
   * Generate XPath for element
   */
  generateXPath(element) {
    if (!element || element === document.documentElement) {
      return '/html';
    }

    const path = [];
    let current = element;

    while (current && current !== document.documentElement) {
      let selector = current.tagName.toLowerCase();
      
      if (current.id) {
        selector += `[@id='${current.id}']`;
        path.unshift(selector);
        break;
      } else {
        let sibling = current;
        let nth = 1;
        while (sibling = sibling.previousElementSibling) {
          if (sibling.tagName.toLowerCase() === selector) nth++;
        }
        if (nth !== 1) selector += `[${nth}]`;
      }
      path.unshift(selector);
      current = current.parentElement;
    }

    return '/' + path.join('/');
  }

  /**
   * Add event listener with tracking
   */
  addEventListener(event, handler, useCapture = false) {
    document.addEventListener(event, handler, useCapture);
    
    if (!this.eventListeners.has(event)) {
      this.eventListeners.set(event, []);
    }
    this.eventListeners.get(event).push({ handler, useCapture });
  }

  /**
   * Send action data to background script
   */
  sendAction(actionData) {
    try {
      chrome.runtime.sendMessage({ type: 'RECORD_ACTION', data: actionData }, () => {
        void chrome.runtime.lastError;
      });
    } catch (e) {
      // Ignore
    }
  }

  /**
   * Clean up observers and listeners
   */
  cleanup() {
    // Clean up mutation observer
    if (this.mutationObserver) {
      this.mutationObserver.disconnect();
      this.mutationObserver = null;
    }

    // Clean up performance observer
    if (this.performanceObserver) {
      this.performanceObserver.disconnect();
      this.performanceObserver = null;
    }

    // Clean up event listeners
    this.eventListeners.forEach((listeners, event) => {
      listeners.forEach(({ handler, useCapture }) => {
        document.removeEventListener(event, handler, useCapture);
      });
    });
    this.eventListeners.clear();
  }
}

// Initialize content recorder
const contentRecorder = new ContentRecorder();

// Export for debugging
if (typeof globalThis !== 'undefined') {
  globalThis.contentRecorder = contentRecorder;
}
