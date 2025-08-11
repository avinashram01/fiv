// Add this at the VERY TOP to ensure script is loaded
console.log('[Background] Script initialized');

// Add this to your existing message listener
if (request.type === 'PING') {
  console.log('[Background] Received ping');
  sendResponse({ alive: true });
  return true;
}

// Keep service worker alive (for Manifest V3)
let keepAlive = setInterval(() => {
  console.log('[Background] Keeping service worker alive');
}, 20000);




chrome.action.onClicked.addListener((tab) => {
  if (tab.id) {
    chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ['inject.js']
    });
  }
});

// Listen for tab updates to auto-reopen extension after refresh
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete' && tab.url && tab.url.startsWith('http')) {
    // Check if the page has the reopen flag
    chrome.scripting.executeScript({
      target: { tabId: tabId },
      func: () => {
        return localStorage.getItem('reopenExtension') === 'true';
      }
    }).then((results) => {
      if (results && results[0] && results[0].result) {
        // Auto-reopen the extension
        chrome.scripting.executeScript({
          target: { tabId: tabId },
          files: ['inject.js']
        });
      }
    }).catch(() => {
      // Ignore errors (e.g., if page doesn't allow scripting)
    });
  }
});



// Extension installation handler
chrome.runtime.onInstalled.addListener(() => {
  console.log('[Background] Extension installed');
  chrome.contextMenus.create({
    id: 'openDueScope',
    title: 'Open Due Scope',
    contexts: ['all']
  });
});

// Context menu handler
chrome.contextMenus.onClicked.addListener(() => {
  console.log('[Background] Context menu clicked');
  chrome.tabs.create({ url: 'index.html' });
});

// Unified message handler
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log(`[Background] Received ${request.type} message from ${sender.id}`);
  
  // Handle payment requests
  if (request.type === 'createCheckoutSession') {
    console.log('[Background] Processing payment request:', {
      userId: request.data.userId,
      email: request.data.userEmail
    });
    
    createCheckoutSession(request.data)
      .then(url => {
        console.log('[Background] Payment session created:', url);
        sendResponse({ url });
      })
      .catch(error => {
        console.error('[Background] Payment error:', error);
        sendResponse({ error: error.message });
      });
    
    return true; // Required for async response
  }
  
  // Handle auth requests
  if (request.type === 'getAuthToken') {
    console.log('[Background] getAuthToken request received');
    chrome.identity.getAuthToken({ interactive: true }, (token) => {
      if (chrome.runtime.lastError) {
        console.error('[Background] Auth token error:', chrome.runtime.lastError);
        sendResponse({ error: chrome.runtime.lastError.message });
      } else {
        sendResponse({ token });
      }
    });
    return true;
  }
  
  console.warn('[Background] Unhandled message type:', request.type);
});

// Enhanced checkout function
async function createCheckoutSession(sessionData) {
  try {
    const endpoint = 'http://localhost:4242/create-checkout-session';
    console.log('[Background] Calling server endpoint:', endpoint);
    
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...sessionData,
        // Ensure URLs use chrome-extension protocol
        success_url: chrome.runtime.getURL('success.html') + `?uid=${sessionData.userId}`,
        cancel_url: chrome.runtime.getURL('cancel.html')
      })
    });

    console.log('[Background] Server response status:', response.status);
    
    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Server error: ${response.status} - ${errorText}`);
    }

    const data = await response.json();
    console.log('[Background] Stripe session created:', data.url);
    
    // Open checkout in new tab with error handling
    return new Promise((resolve) => {
      chrome.tabs.create({ url: data.url }, (tab) => {
        if (chrome.runtime.lastError) {
          throw new Error(`Tab error: ${chrome.runtime.lastError}`);
        }
        console.log('[Background] Opened checkout tab:', tab.id);
        resolve(data.url);
      });
    });
    
  } catch (error) {
    console.error('[Background] Full payment error:', error);
    throw error;
  }
}

// Stripe redirect handler
chrome.webNavigation.onBeforeNavigate.addListener((details) => {
  if (details.url.includes('success.html')) {
    console.log('[Background] Detected success page navigation');
    // Add any success handling logic here
  } else if (details.url.includes('cancel.html')) {
    console.log('[Background] Detected cancel page navigation');
  }
});