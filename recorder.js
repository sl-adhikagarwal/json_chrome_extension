/**
 * Advanced Recorder Helper for User Action Recorder Chrome Extension
 * Provides additional signal capture capabilities and utilities
 */

class AdvancedRecorder {
  constructor() {
    this.isInitialized = false;
    this.performanceMetrics = new Map();
    this.resourceTimings = new Map();
    this.userTimings = new Map();
    this.intersectionObserver = null;
    this.visibilityObserver = null;
    
    this.initialize();
  }

  /**
   * Initialize advanced recording capabilities
   */
  initialize() {
    if (this.isInitialized) return;
    
    this.setupResourceTimingObserver();
    this.setupUserTimingObserver();
    this.setupIntersectionObserver();
    this.setupVisibilityObserver();
    this.setupWebSocketObserver();
    this.setupFormObserver();
    this.setupErrorObserver();
    
    this.isInitialized = true;
    console.log('Advanced recorder initialized');
  }

  /**
   * Set up resource timing observer
   */
  setupResourceTimingObserver() {
    if (!('PerformanceObserver' in window)) return;

    try {
      const resourceObserver = new PerformanceObserver((list) => {
        list.getEntries().forEach((entry) => {
          this.recordResourceTiming(entry);
        });
      });
      resourceObserver.observe({ entryTypes: ['resource'] });
    } catch (error) {
      console.warn('Resource timing observer not supported:', error);
    }
  }

  /**
   * Set up user timing observer
   */
  setupUserTimingObserver() {
    if (!('PerformanceObserver' in window)) return;

    try {
      const userTimingObserver = new PerformanceObserver((list) => {
        list.getEntries().forEach((entry) => {
          this.recordUserTiming(entry);
        });
      });
      userTimingObserver.observe({ entryTypes: ['measure', 'mark'] });
    } catch (error) {
      console.warn('User timing observer not supported:', error);
    }
  }

  /**
   * Set up intersection observer for element visibility
   */
  setupIntersectionObserver() {
    if (!('IntersectionObserver' in window)) return;

    this.intersectionObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        this.recordElementVisibility(entry);
      });
    }, {
      threshold: [0, 0.25, 0.5, 0.75, 1.0],
      rootMargin: '0px'
    });

    // Observe all elements with data attributes or important classes
    this.observeImportantElements();
  }

  /**
   * Set up visibility change observer
   */
  setupVisibilityObserver() {
    document.addEventListener('visibilitychange', () => {
      this.recordVisibilityChange();
    });
  }

  /**
   * Set up WebSocket observer
   */
  setupWebSocketObserver() {
    const originalWebSocket = window.WebSocket;
    const self = this;

    window.WebSocket = function(url, protocols) {
      const ws = new originalWebSocket(url, protocols);
      self.observeWebSocket(ws, url);
      return ws;
    };

    // Copy static properties
    Object.setPrototypeOf(window.WebSocket, originalWebSocket);
    Object.defineProperty(window.WebSocket, 'prototype', {
      value: originalWebSocket.prototype,
      writable: false
    });
  }

  /**
   * Set up form observer
   */
  setupFormObserver() {
    document.addEventListener('submit', (event) => {
      this.recordFormSubmission(event);
    }, true);

    document.addEventListener('change', (event) => {
      if (event.target.tagName === 'SELECT' || event.target.type === 'checkbox' || event.target.type === 'radio') {
        this.recordFormChange(event);
      }
    }, true);
  }

  /**
   * Set up error observer
   */
  setupErrorObserver() {
    window.addEventListener('error', (event) => {
      this.recordError(event);
    });

    window.addEventListener('unhandledrejection', (event) => {
      this.recordPromiseRejection(event);
    });
  }

  /**
   * Record resource timing information
   */
  recordResourceTiming(entry) {
    const resourceData = {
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
      redirectStart: entry.redirectStart,
      redirectEnd: entry.redirectEnd,
      fetchStart: entry.fetchStart,
      domainLookupStart: entry.domainLookupStart,
      domainLookupEnd: entry.domainLookupEnd,
      connectStart: entry.connectStart,
      connectEnd: entry.connectEnd,
      secureConnectionStart: entry.secureConnectionStart,
      requestStart: entry.requestStart,
      responseStart: entry.responseStart,
      responseEnd: entry.responseEnd
    };

    this.sendAdvancedSignal(resourceData);
  }

  /**
   * Record user timing marks and measures
   */
  recordUserTiming(entry) {
    const timingData = {
      type: 'user_timing',
      timestamp: Date.now(),
      name: entry.name,
      entryType: entry.entryType,
      startTime: entry.startTime,
      duration: entry.duration
    };

    this.sendAdvancedSignal(timingData);
  }

  /**
   * Record element visibility changes
   */
  recordElementVisibility(entry) {
    const visibilityData = {
      type: 'element_visibility',
      timestamp: Date.now(),
      target: this.getElementInfo(entry.target),
      intersectionRatio: entry.intersectionRatio,
      isIntersecting: entry.isIntersecting,
      boundingClientRect: entry.boundingClientRect,
      intersectionRect: entry.intersectionRect,
      rootBounds: entry.rootBounds
    };

    this.sendAdvancedSignal(visibilityData);
  }

  /**
   * Record page visibility changes
   */
  recordVisibilityChange() {
    const visibilityData = {
      type: 'page_visibility',
      timestamp: Date.now(),
      hidden: document.hidden,
      visibilityState: document.visibilityState
    };

    this.sendAdvancedSignal(visibilityData);
  }

  /**
   * Observe WebSocket connections
   */
  observeWebSocket(ws, url) {
    const connectionData = {
      type: 'websocket_connection',
      timestamp: Date.now(),
      url: url,
      readyState: ws.readyState
    };

    this.sendAdvancedSignal(connectionData);

    ws.addEventListener('open', () => {
      this.sendAdvancedSignal({
        type: 'websocket_open',
        timestamp: Date.now(),
        url: url
      });
    });

    ws.addEventListener('message', (event) => {
      this.sendAdvancedSignal({
        type: 'websocket_message',
        timestamp: Date.now(),
        url: url,
        data: typeof event.data === 'string' ? event.data.substring(0, 1000) : '[Binary Data]'
      });
    });

    ws.addEventListener('close', (event) => {
      this.sendAdvancedSignal({
        type: 'websocket_close',
        timestamp: Date.now(),
        url: url,
        code: event.code,
        reason: event.reason
      });
    });

    ws.addEventListener('error', (event) => {
      this.sendAdvancedSignal({
        type: 'websocket_error',
        timestamp: Date.now(),
        url: url,
        error: event.error?.message || 'Unknown error'
      });
    });
  }

  /**
   * Record form submissions
   */
  recordFormSubmission(event) {
    const form = event.target;
    const formData = {
      type: 'form_submission',
      timestamp: Date.now(),
      form: this.getElementInfo(form),
      action: form.action,
      method: form.method,
      fields: this.getFormFields(form)
    };

    this.sendAdvancedSignal(formData);
  }

  /**
   * Record form field changes
   */
  recordFormChange(event) {
    const field = event.target;
    const changeData = {
      type: 'form_change',
      timestamp: Date.now(),
      field: this.getElementInfo(field),
      value: field.value,
      checked: field.checked,
      selectedIndex: field.selectedIndex
    };

    this.sendAdvancedSignal(changeData);
  }

  /**
   * Record JavaScript errors
   */
  recordError(event) {
    const errorData = {
      type: 'javascript_error',
      timestamp: Date.now(),
      message: event.message,
      filename: event.filename,
      lineno: event.lineno,
      colno: event.colno,
      error: event.error?.stack || event.error?.toString()
    };

    this.sendAdvancedSignal(errorData);
  }

  /**
   * Record unhandled promise rejections
   */
  recordPromiseRejection(event) {
    const rejectionData = {
      type: 'promise_rejection',
      timestamp: Date.now(),
      reason: event.reason?.toString(),
      promise: event.promise
    };

    this.sendAdvancedSignal(rejectionData);
  }

  /**
   * Observe important elements for intersection
   */
  observeImportantElements() {
    if (!this.intersectionObserver) return;

    // Observe elements with data attributes
    const dataElements = document.querySelectorAll('[data-testid], [data-cy], [data-qa], [data-test]');
    dataElements.forEach(element => {
      this.intersectionObserver.observe(element);
    });

    // Observe form elements
    const formElements = document.querySelectorAll('form, input, select, textarea, button');
    formElements.forEach(element => {
      this.intersectionObserver.observe(element);
    });

    // Observe links and buttons
    const interactiveElements = document.querySelectorAll('a, button, [role="button"], [onclick]');
    interactiveElements.forEach(element => {
      this.intersectionObserver.observe(element);
    });
  }

  /**
   * Get form fields information
   */
  getFormFields(form) {
    const fields = [];
    const formElements = form.elements;

    for (let i = 0; i < formElements.length; i++) {
      const element = formElements[i];
      if (element.name) {
        fields.push({
          name: element.name,
          type: element.type,
          value: element.type === 'password' ? '[HIDDEN]' : element.value,
          required: element.required,
          disabled: element.disabled
        });
      }
    }

    return fields;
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
      semanticDescription: this.generateSemanticDescription(element),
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
      fontWeight: computed.fontWeight,
      width: computed.width,
      height: computed.height,
      margin: computed.margin,
      padding: computed.padding,
      border: computed.border
    };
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
   * Generate semantic description for element
   */
  generateSemanticDescription(element) {
    const descriptions = [];

    // Add role information
    const role = element.getAttribute('role') || this.inferRole(element);
    if (role) descriptions.push(`role: ${role}`);

    // Add aria labels
    const ariaLabel = element.getAttribute('aria-label');
    if (ariaLabel) descriptions.push(`aria-label: ${ariaLabel}`);

    const ariaLabelledBy = element.getAttribute('aria-labelledby');
    if (ariaLabelledBy) descriptions.push(`aria-labelledby: ${ariaLabelledBy}`);

    // Add text content if meaningful
    const text = element.textContent?.trim();
    if (text && text.length > 0 && text.length < 50) {
      descriptions.push(`text: "${text}"`);
    }

    // Add data attributes
    const dataAttrs = Array.from(element.attributes)
      .filter(attr => attr.name.startsWith('data-'))
      .map(attr => `${attr.name}: ${attr.value}`)
      .slice(0, 3); // Limit to first 3 data attributes

    descriptions.push(...dataAttrs);

    return descriptions.join(', ');
  }

  /**
   * Infer element role based on tag and attributes
   */
  inferRole(element) {
    const tag = element.tagName.toLowerCase();
    
    if (tag === 'button' || element.type === 'button') return 'button';
    if (tag === 'a' && element.href) return 'link';
    if (tag === 'input') {
      if (element.type === 'checkbox') return 'checkbox';
      if (element.type === 'radio') return 'radio';
      if (element.type === 'submit') return 'button';
      return 'textbox';
    }
    if (tag === 'select') return 'combobox';
    if (tag === 'textarea') return 'textbox';
    if (tag === 'img') return 'img';
    if (tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'h4' || tag === 'h5' || tag === 'h6') return 'heading';
    
    return null;
  }

  /**
   * Send advanced signal to background script
   */
  sendAdvancedSignal(signalData) {
    // Add advanced signal flag
    signalData.isAdvancedSignal = true;

    try {
      chrome.runtime.sendMessage({ type: 'RECORD_ACTION', data: signalData }, () => {
        void chrome.runtime.lastError;
      });
    } catch (e) {
      // Ignore
    }
  }

  /**
   * Get performance metrics summary
   */
  getPerformanceSummary() {
    const navigation = performance.getEntriesByType('navigation')[0];
    const paint = performance.getEntriesByType('paint');
    
    return {
      navigation: navigation ? {
        domContentLoaded: navigation.domContentLoadedEventEnd - navigation.navigationStart,
        loadComplete: navigation.loadEventEnd - navigation.navigationStart
      } : null,
      paint: paint.reduce((acc, entry) => {
        acc[entry.name] = entry.startTime;
        return acc;
      }, {}),
      memory: performance.memory ? {
        usedJSHeapSize: performance.memory.usedJSHeapSize,
        totalJSHeapSize: performance.memory.totalJSHeapSize,
        jsHeapSizeLimit: performance.memory.jsHeapSizeLimit
      } : null
    };
  }

  /**
   * Clean up observers
   */
  cleanup() {
    if (this.intersectionObserver) {
      this.intersectionObserver.disconnect();
      this.intersectionObserver = null;
    }

    this.isInitialized = false;
  }
}

// Initialize advanced recorder
const advancedRecorder = new AdvancedRecorder();

// Export for debugging
if (typeof globalThis !== 'undefined') {
  globalThis.advancedRecorder = advancedRecorder;
}
