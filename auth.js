// Telegram Authentication Module
class TelegramAuth {
  constructor() {
    this.botId = '8391279001:AAG_NB_UUOddLHsqrCinrx6LOMK-xEQuo0k' // Replace with your Telegram Bot ID
    this.userData = null;
    this.sessionKey = 'telegram_user_session';
    this.init();
  }

  async init() {
    // Check for existing session
    await this.checkSession();
    
    // Inject Telegram Widget
    this.injectTelegramWidget();
    
    // Set up logout handler
    document.getElementById('logout-btn')?.addEventListener('click', () => this.logout());
  }

  // Check for existing valid session
  async checkSession() {
    try {
      const sessionData = localStorage.getItem(this.sessionKey);
      if (!sessionData) return false;

      const { user, timestamp, hash } = JSON.parse(sessionData);
      
      // Check if session is expired (7 days)
      const isExpired = Date.now() - timestamp > 7 * 24 * 60 * 60 * 1000;
      if (isExpired) {
        this.clearSession();
        return false;
      }

      // Verify hash (simplified client-side verification)
      // In production, you would verify with Telegram's API
      const expectedHash = await this.generateHash(user);
      if (hash === expectedHash) {
        this.userData = user;
        this.updateUI();
        return true;
      } else {
        this.clearSession();
        return false;
      }
    } catch (error) {
      console.error('Session check failed:', error);
      this.clearSession();
      return false;
    }
  }

  // Inject Telegram Login Widget
  injectTelegramWidget() {
    const container = document.getElementById('telegram-login-container');
    if (!container) return;

    container.innerHTML = '';
    
    window.TelegramLoginWidget = {
      onAuth: (user) => this.onTelegramAuth(user),
      botId: this.botId,
      requestAccess: 'write'
    };

    const script = document.createElement('script');
    script.src = 'https://telegram.org/js/telegram-widget.js?22';
    script.setAttribute('data-telegram-login', 'voicenotes_bot');
    script.setAttribute('data-size', 'large');
    script.setAttribute('data-radius', '20');
    script.setAttribute('data-auth-url', '/auth-callback');
    script.setAttribute('data-request-access', 'write');
    script.async = true;
    
    container.appendChild(script);
  }

  // Handle Telegram authentication callback
  async onTelegramAuth(user) {
    try {
      console.log('Telegram auth received:', user);
      
      // Validate required fields
      if (!user.id || !user.first_name || !user.hash) {
        throw new Error('Invalid user data');
      }

      // Store user data
      this.userData = {
        id: user.id,
        firstName: user.first_name,
        lastName: user.last_name || '',
        username: user.username || '',
        photoUrl: user.photo_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(user.first_name)}&background=007AFF&color=fff`,
        authDate: user.auth_date,
        hash: user.hash
      };

      // Create and store session
      await this.createSession(this.userData);
      
      // Update UI
      this.updateUI();
      
      // Show success message
      this.showNotification(`Welcome, ${this.userData.firstName}!`);
      
      // Hide auth screen, show app
      document.getElementById('auth-screen').style.display = 'none';
      document.getElementById('app-container').style.display = 'flex';
      
      // Initialize notes for this user
      if (window.notesManager) {
        await window.notesManager.init(this.userData.id);
      }
      
    } catch (error) {
      console.error('Authentication failed:', error);
      this.showNotification('Authentication failed. Please try again.', 'error');
    }
  }

  // Create secure session
  async createSession(user) {
    try {
      const timestamp = Date.now();
      const hash = await this.generateHash(user);
      
      const sessionData = {
        user,
        timestamp,
        hash
      };
      
      localStorage.setItem(this.sessionKey, JSON.stringify(sessionData));
      
      // Also store in IndexedDB for additional security
      await this.storeInIndexedDB(sessionData);
      
    } catch (error) {
      console.error('Session creation failed:', error);
      throw error;
    }
  }

  // Generate simple hash for session verification
  async generateHash(data) {
    const str = JSON.stringify(data);
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return hash.toString();
  }

  // Store session in IndexedDB
  async storeInIndexedDB(sessionData) {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open('VoiceNotesAuth', 1);
      
      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains('sessions')) {
          db.createObjectStore('sessions', { keyPath: 'userId' });
        }
      };
      
      request.onsuccess = (event) => {
        const db = event.target.result;
        const transaction = db.transaction('sessions', 'readwrite');
        const store = transaction.objectStore('sessions');
        
        const sessionRecord = {
          userId: sessionData.user.id,
          ...sessionData
        };
        
        const putRequest = store.put(sessionRecord);
        
        putRequest.onsuccess = () => resolve();
        putRequest.onerror = (error) => reject(error);
      };
      
      request.onerror = (error) => reject(error);
    });
  }

  // Update UI with user data
  updateUI() {
    if (!this.userData) return;
    
    const avatar = document.getElementById('user-avatar');
    const dropdownAvatar = document.getElementById('dropdown-avatar');
    const dropdownName = document.getElementById('dropdown-name');
    const dropdownUsername = document.getElementById('dropdown-username');
    
    if (avatar) avatar.src = this.userData.photoUrl;
    if (dropdownAvatar) dropdownAvatar.src = this.userData.photoUrl;
    if (dropdownName) {
      const fullName = this.userData.lastName 
        ? `${this.userData.firstName} ${this.userData.lastName}`
        : this.userData.firstName;
      dropdownName.textContent = fullName;
    }
    if (dropdownUsername) {
      dropdownUsername.textContent = this.userData.username 
        ? `@${this.userData.username}`
        : 'No username';
    }
  }

  // Logout user
  async logout() {
    try {
      // Clear session data
      this.clearSession();
      
      // Clear IndexedDB data for this user
      await this.clearUserData();
      
      // Show auth screen
      document.getElementById('auth-screen').style.display = 'flex';
      document.getElementById('app-container').style.display = 'none';
      
      // Reset UI
      this.userData = null;
      
      this.showNotification('Logged out successfully');
      
    } catch (error) {
      console.error('Logout failed:', error);
    }
  }

  // Clear session data
  clearSession() {
    localStorage.removeItem(this.sessionKey);
    sessionStorage.clear();
  }

  // Clear user data from IndexedDB
  async clearUserData() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open('VoiceNotesAuth', 1);
      
      request.onsuccess = (event) => {
        const db = event.target.result;
        const transaction = db.transaction('sessions', 'readwrite');
        const store = transaction.objectStore('sessions');
        
        if (this.userData?.id) {
          const deleteRequest = store.delete(this.userData.id);
          deleteRequest.onsuccess = () => resolve();
          deleteRequest.onerror = (error) => reject(error);
        } else {
          resolve();
        }
      };
      
      request.onerror = (error) => reject(error);
    });
  }

  // Get current user
  getCurrentUser() {
    return this.userData;
  }

  // Check if user is authenticated
  isAuthenticated() {
    return !!this.userData;
  }

  // Show notification
  showNotification(message, type = 'success') {
    // Create notification element
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.textContent = message;
    notification.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      padding: 12px 20px;
      background: ${type === 'error' ? '#FF3B30' : '#34C759'};
      color: white;
      border-radius: 8px;
      z-index: 1000;
      box-shadow: 0 4px 12px rgba(0,0,0,0.15);
      animation: slideIn 0.3s ease;
    `;
    
    document.body.appendChild(notification);
    
    // Remove after 3 seconds
    setTimeout(() => {
      notification.style.animation = 'slideOut 0.3s ease';
      setTimeout(() => {
        document.body.removeChild(notification);
      }, 300);
    }, 3000);
  }
}

// Initialize auth when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  window.telegramAuth = new TelegramAuth();
});

// Export for other modules
if (typeof module !== 'undefined') {
  module.exports = TelegramAuth;
}
