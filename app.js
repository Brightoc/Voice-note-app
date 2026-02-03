// Main Application Module
class VoiceNotesApp {
  constructor() {
    this.isInitialized = false;
    this.init();
  }

  async init() {
    try {
      // Hide loading screen after a brief delay
      setTimeout(() => {
        this.hideLoadingScreen();
      }, 1000);
      
      // Check if user is authenticated
      await this.checkAuthentication();
      
      // Initialize modules
      await this.initializeModules();
      
      // Setup event listeners
      this.setupEventListeners();
      
      // Check for updates
      this.checkForUpdates();
      
      this.isInitialized = true;
      console.log('VoiceNotes app initialized');
      
    } catch (error) {
      console.error('App initialization failed:', error);
      this.showError('Failed to initialize app. Please refresh the page.');
    }
  }

  // Hide loading screen
  hideLoadingScreen() {
    const loadingScreen = document.getElementById('loading-screen');
    if (loadingScreen) {
      loadingScreen.style.opacity = '0';
      setTimeout(() => {
        loadingScreen.style.display = 'none';
      }, 300);
    }
  }

  // Check authentication
  async checkAuthentication() {
    const authScreen = document.getElementById('auth-screen');
    const appContainer = document.getElementById('app-container');
    
    // Check if Telegram auth is available
    if (window.telegramAuth) {
      const isAuthenticated = window.telegramAuth.isAuthenticated();
      
      if (isAuthenticated) {
        authScreen.style.display = 'none';
        appContainer.style.display = 'flex';
      } else {
        authScreen.style.display = 'flex';
        appContainer.style.display = 'none';
      }
    } else {
      // Show auth screen if Telegram auth not available
      authScreen.style.display = 'flex';
      appContainer.style.display = 'none';
    }
  }

  // Initialize modules
  async initializeModules() {
    // Wait for Telegram auth to complete
    if (window.telegramAuth?.userData) {
      const userId = window.telegramAuth.userData.id;
      
      // Initialize notes manager with user ID
      if (window.notesManager) {
        await window.notesManager.init(userId);
      }
      
      // Initialize voice recognition
      if (window.voiceToText) {
        // Voice recognition is already initialized
      }
      
      // Initialize UI manager
      if (window.uiManager) {
        // UI manager is already initialized
      }
    }
  }

  // Setup event listeners
  setupEventListeners() {
    // Online/Offline detection
    window.addEventListener('online', () => this.handleOnlineStatus());
    window.addEventListener('offline', () => this.handleOfflineStatus());
    
    // Service Worker updates
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        this.showUpdateNotification();
      });
    }
    
    // Before unload - save any unsaved changes
    window.addEventListener('beforeunload', (e) => {
      if (window.notesManager?.currentNote) {
        // Trigger immediate save
        window.notesManager.autoSaveNote();
      }
    });
    
    // Visibility change - pause voice when tab is hidden
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && window.voiceToText?.isListening) {
        window.voiceToText.togglePause();
      }
    });
    
    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => this.handleKeyboardShortcuts(e));
    
    // Resize handling
    window.addEventListener('resize', () => this.handleResize());
  }

  // Handle online status
  handleOnlineStatus() {
    console.log('App is online');
    this.showNotification('You are back online', 'success');
  }

  // Handle offline status
  handleOfflineStatus() {
    console.log('App is offline');
    this.showNotification('You are offline. All data is saved locally.', 'warning');
  }

  // Check for updates
  async checkForUpdates() {
    if ('serviceWorker' in navigator) {
      try {
        const registration = await navigator.serviceWorker.ready;
        
        // Check for updates every hour
        setInterval(async () => {
          await registration.update();
        }, 60 * 60 * 1000);
        
      } catch (error) {
        console.error('Update check failed:', error);
      }
    }
  }

  // Show update notification
  showUpdateNotification() {
    const notification = document.createElement('div');
    notification.className = 'update-notification';
    notification.innerHTML = `
      <p>New version available</p>
      <button id="refresh-app">Refresh</button>
    `;
    notification.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      background: var(--primary-color);
      color: white;
      padding: 15px;
      border-radius: 8px;
      box-shadow: 0 4px 12px rgba(0,0,0,0.15);
      z-index: 1001;
      animation: slideIn 0.3s ease;
    `;
    
    document.body.appendChild(notification);
    
    // Refresh button
    const refreshBtn = notification.querySelector('#refresh-app');
    if (refreshBtn) {
      refreshBtn.style.cssText = `
        background: white;
        color: var(--primary-color);
        border: none;
        padding: 5px 15px;
        border-radius: 4px;
        cursor: pointer;
        margin-left: 10px;
        font-weight: bold;
      `;
      
      refreshBtn.addEventListener('click', () => {
        window.location.reload();
      });
    }
    
    // Auto-remove after 10 seconds
    setTimeout(() => {
      if (notification.parentNode) {
        notification.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => {
          if (notification.parentNode) {
            document.body.removeChild(notification);
          }
        }, 300);
      }
    }, 10000);
  }

  // Handle keyboard shortcuts
  handleKeyboardShortcuts(e) {
    // Don't trigger shortcuts when typing in inputs
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable) {
      return;
    }
    
    // Cmd/Ctrl + N: New note
    if ((e.ctrlKey || e.metaKey) && e.key === 'n') {
      e.preventDefault();
      if (window.notesManager) {
        window.notesManager.createNote();
      }
    }
    
    // Cmd/Ctrl + F: Search
    if ((e.ctrlKey || e.metaKey) && e.key === 'f') {
      e.preventDefault();
      const searchInput = document.getElementById('search-input');
      if (searchInput) {
        searchInput.focus();
      }
    }
    
    // Cmd/Ctrl + S: Save
    if ((e.ctrlKey || e.metaKey) && e.key === 's') {
      e.preventDefault();
      if (window.notesManager?.currentNote) {
        window.notesManager.autoSaveNote();
      }
    }
    
    // Cmd/Ctrl + E: Export
    if ((e.ctrlKey || e.metaKey) && e.key === 'e') {
      e.preventDefault();
      if (window.uiManager) {
        window.uiManager.exportData();
      }
    }
    
    // Cmd/Ctrl + ,: Settings
    if ((e.ctrlKey || e.metaKey) && e.key === ',') {
      e.preventDefault();
      // Open settings modal
    }
    
    // Escape: Clear search
    if (e.key === 'Escape') {
      const searchInput = document.getElementById('search-input');
      if (searchInput && searchInput.value) {
        searchInput.value = '';
        searchInput.dispatchEvent(new Event('input'));
      }
    }
    
    // Space: Start/Stop voice (when not in input)
    if (e.key === ' ' && !e.target.tagName === 'INPUT') {
      e.preventDefault();
      if (window.voiceToText) {
        window.voiceToText.toggleListening();
      }
    }
  }

  // Handle resize
  handleResize() {
    // Adjust layout for mobile
    const isMobile = window.innerWidth <= 768;
    
    if (isMobile) {
      // Auto-collapse sidebar on mobile
      const sidebar = document.getElementById('sidebar');
      const menuToggle = document.getElementById('menu-toggle');
      
      if (sidebar && !sidebar.classList.contains('collapsed')) {
        sidebar.classList.add('collapsed');
        if (menuToggle) {
          menuToggle.innerHTML = '<i class="fas fa-bars"></i>';
        }
      }
    }
  }

  // Show error
  showError(message) {
    const errorDiv = document.createElement('div');
    errorDiv.className = 'global-error';
    errorDiv.innerHTML = `
      <i class="fas fa-exclamation-triangle"></i>
      <span>${message}</span>
      <button onclick="location.reload()">Retry</button>
    `;
    errorDiv.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      background: #FF3B30;
      color: white;
      padding: 15px;
      text-align: center;
      z-index: 10000;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
    `;
    
    document.body.appendChild(errorDiv);
  }

  // Show notification
  showNotification(message, type = 'info') {
    // Use UI manager's notification if available
    if (window.uiManager) {
      window.uiManager.showNotification(message, type);
    } else {
      // Fallback notification
      const notification = document.createElement('div');
      notification.textContent = message;
      notification.style.cssText = `
        position: fixed;
        bottom: 20px;
        left: 50%;
        transform: translateX(-50%);
        padding: 12px 24px;
        background: ${type === 'error' ? '#FF3B30' : type === 'success' ? '#34C759' : '#007AFF'};
        color: white;
        border-radius: 25px;
        z-index: 1000;
        box-shadow: 0 4px 15px rgba(0,0,0,0.2);
      `;
      
      document.body.appendChild(notification);
      
      setTimeout(() => {
        if (notification.parentNode) {
          document.body.removeChild(notification);
        }
      }, 3000);
    }
  }

  // Get app version
  getAppVersion() {
    return '1.0.0';
  }

  // Get storage usage
  async getStorageUsage() {
    if ('storage' in navigator && 'estimate' in navigator.storage) {
      try {
        const estimate = await navigator.storage.estimate();
        const usage = (estimate.usage / estimate.quota) * 100;
        return Math.round(usage);
      } catch (error) {
        console.error('Storage estimate failed:', error);
        return null;
      }
    }
    return null;
  }

  // Update storage indicator
  async updateStorageIndicator() {
    const usage = await this.getStorageUsage();
    if (usage !== null) {
      const storageFill = document.getElementById('storage-fill');
      if (storageFill) {
        storageFill.style.width = `${usage}%`;
        
        // Change color based on usage
        if (usage > 90) {
          storageFill.style.backgroundColor = '#FF3B30';
        } else if (usage > 70) {
          storageFill.style.backgroundColor = '#FF9500';
        } else {
          storageFill.style.backgroundColor = '#34C759';
        }
      }
    }
  }

  // Run periodic tasks
  startPeriodicTasks() {
    // Update storage indicator every minute
    setInterval(() => this.updateStorageIndicator(), 60000);
    
    // Update storage indicator now
    this.updateStorageIndicator();
  }
}

// Initialize app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  window.voiceNotesApp = new VoiceNotesApp();
  
  // Start periodic tasks
  setTimeout(() => {
    if (window.voiceNotesApp) {
      window.voiceNotesApp.startPeriodicTasks();
    }
  }, 5000);
});

// Export for other modules
if (typeof module !== 'undefined') {
  module.exports = VoiceNotesApp;
}