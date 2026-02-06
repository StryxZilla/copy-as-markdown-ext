// Create context menu on install
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "copy-as-markdown",
    title: "Copy as Markdown",
    contexts: ["selection"]
  });
});

// Handle context menu click
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === "copy-as-markdown") {
    chrome.scripting.executeScript({
      target: { tabId: tab.id },
      function: copySelectionAsMarkdown
    });
  }
});

// This function runs in the page context
function copySelectionAsMarkdown() {
  const selection = window.getSelection();
  if (!selection.rangeCount) return;

  const range = selection.getRangeAt(0);
  const container = document.createElement('div');
  container.appendChild(range.cloneContents());

  // Convert HTML to Markdown
  const markdown = htmlToMarkdown(container);
  
  // Copy to clipboard
  navigator.clipboard.writeText(markdown).then(() => {
    showNotification('Copied as Markdown!');
  }).catch(err => {
    console.error('Failed to copy:', err);
    // Fallback
    const textarea = document.createElement('textarea');
    textarea.value = markdown;
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand('copy');
    document.body.removeChild(textarea);
    showNotification('Copied as Markdown!');
  });

  function showNotification(message) {
    const notification = document.createElement('div');
    notification.textContent = message;
    notification.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      background: #10b981;
      color: white;
      padding: 12px 20px;
      border-radius: 8px;
      font-family: -apple-system, BlinkMacSystemFont, sans-serif;
      font-size: 14px;
      font-weight: 500;
      z-index: 999999;
      box-shadow: 0 4px 12px rgba(0,0,0,0.15);
      animation: slideIn 0.3s ease;
    `;
    
    const style = document.createElement('style');
    style.textContent = `
      @keyframes slideIn {
        from { transform: translateX(100px); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
      }
    `;
    document.head.appendChild(style);
    document.body.appendChild(notification);
    
    setTimeout(() => {
      notification.style.animation = 'slideIn 0.3s ease reverse';
      setTimeout(() => notification.remove(), 300);
    }, 2000);
  }

  function htmlToMarkdown(element) {
    let markdown = '';
    
    function processNode(node, listDepth = 0) {
      if (node.nodeType === Node.TEXT_NODE) {
        return node.textContent;
      }
      
      if (node.nodeType !== Node.ELEMENT_NODE) {
        return '';
      }

      const tag = node.tagName.toLowerCase();
      const children = Array.from(node.childNodes).map(n => processNode(n, listDepth)).join('');
      
      switch (tag) {
        case 'h1':
          return `# ${children.trim()}\n\n`;
        case 'h2':
          return `## ${children.trim()}\n\n`;
        case 'h3':
          return `### ${children.trim()}\n\n`;
        case 'h4':
          return `#### ${children.trim()}\n\n`;
        case 'h5':
          return `##### ${children.trim()}\n\n`;
        case 'h6':
          return `###### ${children.trim()}\n\n`;
        case 'p':
          return `${children.trim()}\n\n`;
        case 'br':
          return '\n';
        case 'strong':
        case 'b':
          return `**${children}**`;
        case 'em':
        case 'i':
          return `*${children}*`;
        case 'code':
          return `\`${children}\``;
        case 'pre':
          return `\`\`\`\n${children.trim()}\n\`\`\`\n\n`;
        case 'a':
          const href = node.getAttribute('href') || '';
          return `[${children}](${href})`;
        case 'img':
          const src = node.getAttribute('src') || '';
          const alt = node.getAttribute('alt') || '';
          return `![${alt}](${src})`;
        case 'ul':
          return children + '\n';
        case 'ol':
          return children + '\n';
        case 'li':
          const parent = node.parentElement;
          const isOrdered = parent && parent.tagName.toLowerCase() === 'ol';
          const indent = '  '.repeat(listDepth);
          const bullet = isOrdered ? '1.' : '-';
          const innerContent = Array.from(node.childNodes).map(n => {
            if (n.tagName && (n.tagName.toLowerCase() === 'ul' || n.tagName.toLowerCase() === 'ol')) {
              return '\n' + processNode(n, listDepth + 1);
            }
            return processNode(n, listDepth);
          }).join('');
          return `${indent}${bullet} ${innerContent.trim()}\n`;
        case 'blockquote':
          return children.split('\n').map(line => `> ${line}`).join('\n') + '\n\n';
        case 'hr':
          return '---\n\n';
        case 'del':
        case 's':
        case 'strike':
          return `~~${children}~~`;
        case 'table':
          return processTable(node);
        case 'div':
        case 'span':
        case 'section':
        case 'article':
        case 'main':
        case 'aside':
        case 'header':
        case 'footer':
        case 'nav':
          return children;
        default:
          return children;
      }
    }

    function processTable(table) {
      const rows = Array.from(table.querySelectorAll('tr'));
      if (rows.length === 0) return '';

      let md = '';
      rows.forEach((row, i) => {
        const cells = Array.from(row.querySelectorAll('th, td'));
        const cellContents = cells.map(cell => processNode(cell).trim().replace(/\n/g, ' '));
        md += '| ' + cellContents.join(' | ') + ' |\n';
        
        if (i === 0) {
          md += '| ' + cells.map(() => '---').join(' | ') + ' |\n';
        }
      });
      return md + '\n';
    }

    markdown = processNode(element);
    
    // Clean up excessive newlines
    markdown = markdown.replace(/\n{3,}/g, '\n\n').trim();
    
    return markdown;
  }
}
