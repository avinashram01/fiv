(() => {
  const containerId = 'domain-extension-container';

  // Prevent duplicate panels or iframe injection
  if (window.top !== window) return;
  if (document.getElementById(containerId)) return;

  // Check if we should reopen the extension after a refresh
  const shouldReopen = localStorage.getItem('reopenExtension') === 'true';
  if (shouldReopen) {
    // Clear the flag
    localStorage.removeItem('reopenExtension');
    // Add a small delay to ensure the page is fully loaded
    setTimeout(() => {
      // The extension will be injected by the background script
    }, 100);
  }

  // Create the container
  const container = document.createElement('div');
  container.id = containerId;
  container.style.position = 'fixed';
  container.style.top = '0';
  container.style.right = '0';
  container.style.height = '100vh';
  container.style.width = '400px';
  container.style.backgroundColor = '#fff';
  container.style.zIndex = '999999';
  container.style.borderLeft = '1px solid #ccc';
  container.style.boxShadow = '-2px 0 10px rgba(0,0,0,0.15)';
  container.style.overflow = 'hidden';
  container.style.transition = 'transform 0.3s ease';
  container.style.transform = 'translateX(100%)';

  document.body.appendChild(container);

  // Animate panel into view
  setTimeout(() => {
    container.style.transform = 'translateX(0%)';
  }, 50);

  // Load your app's CSS
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = chrome.runtime.getURL('main.css');
  document.head.appendChild(link);

  // Load your React App (main.js from build) - dynamically find the correct file
  const script = document.createElement('script');
  // Try to find the main.js file with hash
  const mainJsUrl = chrome.runtime.getURL('static/js/main.c6d1a40c.js');
  script.src = mainJsUrl;
  script.defer = true;
  document.body.appendChild(script);

  // Auto-close when switching tabs
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      container.remove();
    }
  });
})();
