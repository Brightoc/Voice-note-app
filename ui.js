// UI Components and Interactions Module
class UIManager {
  constructor() {
    this.theme = localStorage.getItem('theme') || 'light';
    this.sidebarCollapsed = localStorage.getItem('sidebarCollapsed') === 'true';
    this.installPrompt = null;
    this.init();
  }

  async init() {
    this.setupTheme();
    this.setupSidebar();
    this.setupInstallPrompt();
    this.setupEditor();
    this.setupModals();
    this.setupDragAndDrop();
    this.setupAnimations();
  }

  // Setup theme
  setupTheme() {
    // Apply saved theme
    document.documentElement.setAttribute('data-theme', this.theme);
    
    // Update theme toggle button
    const themeToggle = document.getElementById('theme-toggle');
    if (themeToggle) {
      themeToggle.innerHTML = this.theme === 'dark' 
        ? '<i class="fas fa-sun"></i> Light Mode' 
        : '<i class="fas fa-moon"></i> Dark Mode';
      
      themeToggle.addEventListener('click', () => this.toggleTheme());
    }
    
    // Set theme color meta tag
    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) {
      themeColor.content = this.theme === 'dark' ? '#000000' : '#007AFF';
    }
  }

  // Toggle theme
  toggleTheme() {
    this.theme = this.theme === 'light' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', this.theme);
    localStorage.setItem('theme', this.theme);
    
    // Update theme toggle button
    const themeToggle = document.getElementById('theme-toggle');
    if (themeToggle) {
      themeToggle.innerHTML = this.theme === 'dark' 
        ? '<i class="fas fa-sun"></i> Light Mode' 
        : '<i class="fas fa-moon"></i> Dark Mode';
    }
    
    // Update theme color meta tag
    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) {
      themeColor.content = this.theme === 'dark' ? '#000000' : '#007AFF';
    }
  }

  // Setup sidebar
  setupSidebar() {
    const menuToggle = document.getElementById('menu-toggle');
    const sidebar = document.getElementById('sidebar');
    
    if (menuToggle && sidebar) {
      // Apply saved state
      if (this.sidebarCollapsed) {
        sidebar.classList.add('collapsed');
        menuToggle.innerHTML = '<i class="fas fa-bars"></i>';
      }
      
      // Toggle sidebar
      menuToggle.addEventListener('click', () => {
        sidebar.classList.toggle('collapsed');
        this.sidebarCollapsed = sidebar.classList.contains('collapsed');
        localStorage.setItem('sidebarCollapsed', this.sidebarCollapsed);
        
        menuToggle.innerHTML = this.sidebarCollapsed 
          ? '<i class="fas fa-bars"></i>' 
          : '<i class="fas fa-times"></i>';
      });
    }
    
    // Setup new folder button
    const newFolderBtn = document.getElementById('new-folder-btn');
    if (newFolderBtn) {
      newFolderBtn.addEventListener('click', () => this.createNewFolder());
    }
  }

  // Create new folder
  createNewFolder() {
    const folderName = prompt('Enter folder name:');
    if (folderName && folderName.trim()) {
      // In a real implementation, you would save this to IndexedDB
      console.log('Creating folder:', folderName.trim());
      // You would call notesManager.createFolder() here
    }
  }

  // Setup install prompt
  setupInstallPrompt() {
    // Listen for beforeinstallprompt event
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      this.installPrompt = e;
      
      // Show install button
      const installBtn = document.getElementById('install-btn');
      if (installBtn) {
        installBtn.style.display = 'flex';
        installBtn.addEventListener('click', () => this.showInstallPrompt());
      }
      
      // Also show modal for first-time users
      if (!localStorage.getItem('installPromptShown')) {
        setTimeout(() => {
          this.showInstallModal();
          localStorage.setItem('installPromptShown', 'true');
        }, 3000);
      }
    });
    
    // Check if app is already installed
    window.addEventListener('appinstalled', () => {
      console.log('App installed successfully');
      const installBtn = document.getElementById('install-btn');
      if (installBtn) {
        installBtn.style.display = 'none';
      }
    });
    
    // Setup install modal
    const installNowBtn = document.getElementById('install-now');
    const installLaterBtn = document.getElementById('install-later');
    
    if (installNowBtn) {
      installNowBtn.addEventListener('click', () => {
        this.showInstallPrompt();
        this.hideInstallModal();
      });
    }
    
    if (installLaterBtn) {
      installLaterBtn.addEventListener('click', () => this.hideInstallModal());
    }
  }

  // Show install prompt
  async showInstallPrompt() {
    if (!this.installPrompt) return;
    
    this.installPrompt.prompt();
    const { outcome } = await this.installPrompt.userChoice;
    console.log(`User response to install prompt: ${outcome}`);
    
    // Clear the saved prompt
    this.installPrompt = null;
    
    // Hide install button
    const installBtn = document.getElementById('install-btn');
    if (installBtn) {
      installBtn.style.display = 'none';
    }
  }

  // Show install modal
  showInstallModal() {
    const installModal = document.getElementById('install-modal');
    if (installModal) {
      installModal.style.display = 'flex';
    }
  }

  // Hide install modal
  hideInstallModal() {
    const installModal = document.getElementById('install-modal');
    if (installModal) {
      installModal.style.display = 'none';
    }
  }

  // Setup editor
  setupEditor() {
    // Setup toolbar buttons
    document.querySelectorAll('.toolbar-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const command = btn.dataset.command;
        this.executeEditorCommand(command);
      });
    });
    
    // Setup checklist command
    const checklistBtn = document.querySelector('[data-command="insertChecklist"]');
    if (checklistBtn) {
      checklistBtn.addEventListener('click', () => this.insertChecklist());
    }
    
    // Setup link command
    const linkBtn = document.querySelector('[data-command="createLink"]');
    if (linkBtn) {
      linkBtn.addEventListener('click', () => this.createLink());
    }
    
    // Setup code command
    const codeBtn = document.querySelector('[data-command="code"]');
    if (codeBtn) {
      codeBtn.addEventListener('click', () => this.insertCodeBlock());
    }
  }

  // Execute editor command
  executeEditorCommand(command, value = null) {
    document.execCommand(command, false, value);
    document.getElementById('rich-text-editor').focus();
  }

  // Insert checklist
  insertChecklist() {
    const editor = document.getElementById('rich-text-editor');
    if (!editor) return;
    
    const checklistItem = document.createElement('div');
    checklistItem.contentEditable = 'true';
    checklistItem.innerHTML = '<input type="checkbox"> Task item';
    checklistItem.style.marginBottom = '5px';
    
    this.insertAtCursor(checklistItem);
  }

  // Create link
  createLink() {
    const url = prompt('Enter URL:', 'https://');
    if (url) {
      document.execCommand('createLink', false, url);
    }
  }

  // Insert code block
  insertCodeBlock() {
    const codeBlock = document.createElement('pre');
    const code = document.createElement('code');
    code.textContent = '// Your code here';
    codeBlock.appendChild(code);
    
    this.insertAtCursor(codeBlock);
  }

  // Insert element at cursor
  insertAtCursor(element) {
    const editor = document.getElementById('rich-text-editor');
    const selection = window.getSelection();
    
    if (selection.rangeCount > 0) {
      const range = selection.getRangeAt(0);
      range.deleteContents();
      range.insertNode(element);
      
      // Move cursor after inserted element
      const newRange = document.createRange();
      newRange.setStartAfter(element);
      newRange.collapse(true);
      selection.removeAllRanges();
      selection.addRange(newRange);
    } else {
      editor.appendChild(element);
    }
    
    editor.focus();
  }

  // Setup modals
  setupModals() {
    // Click outside modals to close
    document.addEventListener('click', (e) => {
      const modals = document.querySelectorAll('.modal');
      modals.forEach(modal => {
        if (e.target === modal) {
          modal.style.display = 'none';
        }
      });
    });
    
    // Escape key to close modals
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        const modals = document.querySelectorAll('.modal');
        modals.forEach(modal => {
          modal.style.display = 'none';
        });
      }
    });
  }

  // Setup drag and drop
  setupDragAndDrop() {
    const notesList = document.getElementById('notes-list');
    if (!notesList) return;
    
    let draggedNote = null;
    
    // Make note items draggable
    notesList.addEventListener('dragstart', (e) => {
      if (e.target.classList.contains('note-item')) {
        draggedNote = e.target;
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', e.target.dataset.noteId);
        e.target.classList.add('dragging');
      }
    });
    
    notesList.addEventListener('dragend', (e) => {
      if (draggedNote) {
        draggedNote.classList.remove('dragging');
        draggedNote = null;
      }
    });
    
    notesList.addEventListener('dragover', (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      
      const afterElement = this.getDragAfterElement(notesList, e.clientY);
      const draggable = document.querySelector('.dragging');
      
      if (afterElement == null) {
        notesList.appendChild(draggable);
      } else {
        notesList.insertBefore(draggable, afterElement);
      }
    });
    
    // Setup folder drag and drop
    const foldersList = document.getElementById('folders-list');
    if (foldersList) {
      foldersList.addEventListener('dragover', (e) => {
        e.preventDefault();
        const folderItem = e.target.closest('.folder-item');
        if (folderItem) {
          folderItem.classList.add('drag-over');
        }
      });
      
      foldersList.addEventListener('dragleave', (e) => {
        const folderItem = e.target.closest('.folder-item');
        if (folderItem) {
          folderItem.classList.remove('drag-over');
        }
      });
      
      foldersList.addEventListener('drop', async (e) => {
        e.preventDefault();
        const folderItem = e.target.closest('.folder-item');
        if (folderItem && draggedNote) {
          const noteId = draggedNote.dataset.noteId;
          const folderId = folderItem.dataset.folderId;
          
          // Update note's folder
          if (window.notesManager) {
            await window.notesManager.updateNote(noteId, { folderId });
          }
          
          folderItem.classList.remove('drag-over');
        }
      });
    }
  }

  // Get element after which to insert dragged element
  getDragAfterElement(container, y) {
    const draggableElements = [...container.querySelectorAll('.note-item:not(.dragging)')];
    
    return draggableElements.reduce((closest, child) => {
      const box = child.getBoundingClientRect();
      const offset = y - box.top - box.height / 2;
      
      if (offset < 0 && offset > closest.offset) {
        return { offset: offset, element: child };
      } else {
        return closest;
      }
    }, { offset: Number.NEGATIVE_INFINITY }).element;
  }

  // Setup animations
  setupAnimations() {
    // Add CSS animations
    const style = document.createElement('style');
    style.textContent = `
      @keyframes slideIn {
        from { transform: translateX(100%); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
      }
      
      @keyframes slideOut {
        from { transform: translateX(0); opacity: 1; }
        to { transform: translateX(100%); opacity: 0; }
      }
      
      @keyframes slideUp {
        from { transform: translate(-50%, 100%); opacity: 0; }
        to { transform: translate(-50%, 0); opacity: 1; }
      }
      
      @keyframes slideDown {
        from { transform: translate(-50%, 0); opacity: 1; }
        to { transform: translate(-50%, 100%); opacity: 0; }
      }
      
      @keyframes fadeInOut {
        0% { opacity: 0; transform: translate(-50%, 20px); }
        20% { opacity: 1; transform: translate(-50%, 0); }
        80% { opacity: 1; transform: translate(-50%, 0); }
        100% { opacity: 0; transform: translate(-50%, -20px); }
      }
      
      .note-item {
        transition: transform 0.2s ease, box-shadow 0.2s ease;
      }
      
      .note-item.dragging {
        opacity: 0.5;
      }
      
      .folder-item.drag-over {
        background-color: var(--primary-light);
        border: 2px dashed var(--primary-color);
      }
    `;
    document.head.appendChild(style);
  }

  // Export data
  setupExport() {
    const exportBtn = document.getElementById('export-data');
    if (exportBtn) {
      exportBtn.addEventListener('click', () => this.exportData());
    }
  }

  // Export notes as JSON
  async exportData() {
    if (!window.notesManager || !window.telegramAuth?.userData) {
      alert('No data to export');
      return;
    }
    
    try {
      // Get all notes for current user
      const notes = await window.notesManager.loadNotes();
      
      // Prepare export data
      const exportData = {
        version: '1.0',
        exportedAt: new Date().toISOString(),
        user: window.telegramAuth.userData,
        notes: notes,
        count: notes.length
      };
      
      // Create blob and download
      const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `voicenotes-export-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      
      this.showNotification('Export completed successfully', 'success');
    } catch (error) {
      console.error('Export failed:', error);
      this.showNotification('Export failed', 'error');
    }
  }

  // Show notification
  showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `ui-notification ${type}`;
    notification.textContent = message;
    notification.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      padding: 12px 24px;
      background: ${type === 'error' ? '#FF3B30' : type === 'success' ? '#34C759' : '#007AFF'};
      color: white;
      border-radius: 8px;
      z-index: 1000;
      box-shadow: 0 4px 12px rgba(0,0,0,0.15);
      animation: slideIn 0.3s ease;
    `;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
      notification.style.animation = 'slideOut 0.3s ease';
      setTimeout(() => {
        if (notification.parentNode) {
          document.body.removeChild(notification);
        }
      }, 300);
    }, 3000);
  }

  // Lock app
  setupAppLock() {
    const lockBtn = document.getElementById('lock-app');
    if (lockBtn) {
      lockBtn.addEventListener('click', () => this.lockApp());
    }
  }

  // Lock app with PIN
  lockApp() {
    const pin = prompt('Set a 4-digit PIN to lock the app:');
    if (pin && /^\d{4}$/.test(pin)) {
      localStorage.setItem('appLockPin', btoa(pin));
      this.showNotification('App locked with PIN', 'success');
      
      // In a real implementation, you would redirect to lock screen
      // window.location.href = '#lock';
    } else if (pin) {
      alert('Please enter a valid 4-digit PIN');
    }
  }
}

// Initialize UI manager when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  window.uiManager = new UIManager();
});

// Export for other modules
if (typeof module !== 'undefined') {
  module.exports = UIManager;
}