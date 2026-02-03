// Voice-to-Text Module using Web Speech API
class VoiceToText {
  constructor() {
    this.recognition = null;
    this.isListening = false;
    this.isPaused = false;
    this.finalTranscript = '';
    this.interimTranscript = '';
    this.currentLanguage = 'en-US';
    this.supportedLanguages = [
      { code: 'en-US', name: 'English (US)' },
      { code: 'en-GB', name: 'English (UK)' },
      { code: 'fr-FR', name: 'French' },
      { code: 'es-ES', name: 'Spanish' },
      { code: 'de-DE', name: 'German' },
      { code: 'it-IT', name: 'Italian' },
      { code: 'pt-BR', name: 'Portuguese' },
      { code: 'ru-RU', name: 'Russian' },
      { code: 'ja-JP', name: 'Japanese' },
      { code: 'ko-KR', name: 'Korean' },
      { code: 'zh-CN', name: 'Chinese' }
    ];
    this.init();
  }

  // Initialize voice recognition
  init() {
    // Check browser support
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      this.showUnsupportedMessage();
      return;
    }

    // Initialize speech recognition
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    this.recognition = new SpeechRecognition();
    
    // Configure recognition
    this.recognition.continuous = true;
    this.recognition.interimResults = true;
    this.recognition.lang = this.currentLanguage;
    this.recognition.maxAlternatives = 1;
    
    // Set up event handlers
    this.setupRecognitionEvents();
    this.setupUIEvents();
  }

  // Set up recognition event handlers
  setupRecognitionEvents() {
    if (!this.recognition) return;

    this.recognition.onstart = () => {
      this.isListening = true;
      this.updateUIState('listening');
      console.log('Voice recognition started');
    };

    this.recognition.onend = () => {
      this.isListening = false;
      if (!this.isPaused) {
        this.updateUIState('stopped');
      }
      console.log('Voice recognition ended');
    };

    this.recognition.onerror = (event) => {
      console.error('Speech recognition error:', event.error);
      this.handleRecognitionError(event.error);
    };

    this.recognition.onresult = (event) => {
      this.interimTranscript = '';
      
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        
        if (event.results[i].isFinal) {
          this.finalTranscript += transcript + ' ';
          this.processVoiceCommand(transcript.trim());
        } else {
          this.interimTranscript += transcript;
        }
      }
      
      this.updateTranscript();
    };
  }

  // Set up UI event handlers
  setupUIEvents() {
    // Voice toggle button
    const voiceToggle = document.getElementById('voice-toggle');
    if (voiceToggle) {
      voiceToggle.addEventListener('click', () => this.toggleListening());
    }

    // Pause/Resume button
    const pauseResumeBtn = document.getElementById('pause-resume-btn');
    if (pauseResumeBtn) {
      pauseResumeBtn.addEventListener('click', () => this.togglePause());
    }

    // Stop button
    const stopBtn = document.getElementById('stop-btn');
    if (stopBtn) {
      stopBtn.addEventListener('click', () => this.stopListening());
    }

    // Language select
    const languageSelect = document.getElementById('language-select');
    if (languageSelect) {
      // Populate language options
      this.supportedLanguages.forEach(lang => {
        const option = document.createElement('option');
        option.value = lang.code;
        option.textContent = lang.name;
        option.selected = lang.code === this.currentLanguage;
        languageSelect.appendChild(option);
      });
      
      languageSelect.addEventListener('change', (e) => {
        this.currentLanguage = e.target.value;
        if (this.recognition) {
          this.recognition.lang = this.currentLanguage;
        }
      });
    }

    // Voice search button
    const voiceSearchBtn = document.getElementById('voice-search-btn');
    if (voiceSearchBtn) {
      voiceSearchBtn.addEventListener('click', () => this.startVoiceSearch());
    }

    // FAB button
    const fab = document.getElementById('fab');
    if (fab) {
      fab.addEventListener('click', () => this.toggleListening());
    }
  }

  // Toggle listening state
  toggleListening() {
    if (!this.recognition) {
      this.showMicrophonePermissionMessage();
      return;
    }

    if (this.isListening) {
      this.stopListening();
    } else {
      this.startListening();
    }
  }

  // Start listening
  async startListening() {
    try {
      // Request microphone permission
      await navigator.mediaDevices.getUserMedia({ audio: true });
      
      // Reset transcripts
      this.finalTranscript = '';
      this.interimTranscript = '';
      
      // Start recognition
      this.recognition.lang = this.currentLanguage;
      this.recognition.start();
      
      // Update notes manager that this will be a voice note
      if (window.notesManager && !window.notesManager.currentNote) {
        await window.notesManager.createNote({ voiceNote: true });
      }
      
    } catch (error) {
      console.error('Failed to start listening:', error);
      this.handleRecognitionError('permission-denied');
    }
  }

  // Stop listening
  stopListening() {
    if (this.recognition && this.isListening) {
      this.recognition.stop();
      this.isPaused = false;
      this.updateUIState('stopped');
    }
  }

  // Toggle pause state
  togglePause() {
    if (!this.recognition) return;

    if (this.isPaused) {
      this.recognition.start();
      this.isPaused = false;
      this.updateUIState('listening');
    } else {
      this.recognition.stop();
      this.isPaused = true;
      this.updateUIState('paused');
    }
  }

  // Start voice search
  startVoiceSearch() {
    const searchInput = document.getElementById('search-input');
    if (!searchInput) return;

    // Create temporary recognition for search
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const searchRecognition = new SpeechRecognition();
    
    searchRecognition.lang = this.currentLanguage;
    searchRecognition.interimResults = false;
    searchRecognition.maxAlternatives = 1;
    
    searchRecognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      searchInput.value = transcript;
      searchInput.dispatchEvent(new Event('input'));
    };
    
    searchRecognition.onerror = (event) => {
      console.error('Search recognition error:', event.error);
    };
    
    searchRecognition.start();
  }

  // Update transcript in editor
  updateTranscript() {
    if (!window.notesManager?.currentNote) return;
    
    const editor = document.getElementById('rich-text-editor');
    if (!editor) return;
    
    // Get current cursor position
    const selection = window.getSelection();
    const range = selection.getRangeAt(0);
    const cursorPosition = range.startOffset;
    const currentNode = range.startContainer;
    
    // Insert transcript at cursor position
    const fullText = this.finalTranscript + this.interimTranscript;
    
    if (currentNode.nodeType === Node.TEXT_NODE) {
      const text = currentNode.textContent;
      const newText = text.slice(0, cursorPosition) + fullText + text.slice(cursorPosition);
      currentNode.textContent = newText;
      
      // Restore cursor position
      const newRange = document.createRange();
      newRange.setStart(currentNode, cursorPosition + fullText.length);
      newRange.collapse(true);
      selection.removeAllRanges();
      selection.addRange(newRange);
    } else {
      // Append to editor
      editor.innerHTML += fullText;
    }
    
    // Trigger auto-save
    if (window.notesManager) {
      window.notesManager.autoSaveNote();
    }
  }

  // Process voice commands
  processVoiceCommand(transcript) {
    const command = transcript.toLowerCase();
    
    // Show command in UI
    this.showVoiceCommand(transcript);
    
    // Process commands
    if (command.includes('new note')) {
      this.createNewNote();
    } else if (command.includes('save note')) {
      this.saveCurrentNote();
    } else if (command.includes('delete note')) {
      this.deleteCurrentNote();
    } else if (command.includes('stop recording') || command.includes('stop listening')) {
      this.stopListening();
    } else if (command.includes('pin note')) {
      this.pinCurrentNote();
    } else if (command.includes('archive note')) {
      this.archiveCurrentNote();
    } else if (command.startsWith('search for ')) {
      const searchTerm = command.replace('search for ', '');
      this.searchNotes(searchTerm);
    } else if (command.includes('clear') || command.includes('delete all')) {
      this.clearEditor();
    } else if (command.includes('help')) {
      this.showVoiceCommands();
    }
  }

  // Voice command handlers
  createNewNote() {
    if (window.notesManager) {
      window.notesManager.createNote({ voiceNote: true });
      this.showVoiceFeedback('Creating new note...');
    }
  }

  saveCurrentNote() {
    if (window.notesManager?.currentNote) {
      window.notesManager.autoSaveNote();
      this.showVoiceFeedback('Note saved');
    }
  }

  deleteCurrentNote() {
    if (window.notesManager?.currentNote) {
      if (confirm('Delete this note?')) {
        window.notesManager.deleteNote(window.notesManager.currentNote.id);
        this.showVoiceFeedback('Note deleted');
      }
    }
  }

  pinCurrentNote() {
    if (window.notesManager?.currentNote) {
      const pinned = !window.notesManager.currentNote.pinned;
      window.notesManager.updateNote(window.notesManager.currentNote.id, { pinned });
      this.showVoiceFeedback(pinned ? 'Note pinned' : 'Note unpinned');
    }
  }

  archiveCurrentNote() {
    if (window.notesManager?.currentNote) {
      const archived = !window.notesManager.currentNote.archived;
      window.notesManager.updateNote(window.notesManager.currentNote.id, { archived });
      this.showVoiceFeedback(archived ? 'Note archived' : 'Note unarchived');
    }
  }

  searchNotes(term) {
    const searchInput = document.getElementById('search-input');
    if (searchInput) {
      searchInput.value = term;
      searchInput.dispatchEvent(new Event('input'));
      this.showVoiceFeedback(`Searching for ${term}`);
    }
  }

  clearEditor() {
    const editor = document.getElementById('rich-text-editor');
    if (editor) {
      editor.innerHTML = '<p></p>';
      this.showVoiceFeedback('Editor cleared');
    }
  }

  // Update UI state
  updateUIState(state) {
    const voiceToggle = document.getElementById('voice-toggle');
    const voiceStatus = document.getElementById('voice-status');
    const voiceStatusText = document.getElementById('voice-status-text');
    const pauseResumeBtn = document.getElementById('pause-resume-btn');
    const fab = document.getElementById('fab');
    
    if (!voiceToggle || !voiceStatus) return;
    
    switch (state) {
      case 'listening':
        voiceToggle.innerHTML = '<i class="fas fa-microphone"></i> <span>Stop Dictation</span>';
        voiceToggle.classList.add('recording');
        voiceStatus.style.display = 'flex';
        voiceStatusText.textContent = 'Listening...';
        pauseResumeBtn.innerHTML = '<i class="fas fa-pause"></i>';
        
        if (fab) {
          fab.classList.add('recording');
          fab.innerHTML = '<i class="fas fa-stop"></i>';
        }
        break;
        
      case 'paused':
        voiceStatusText.textContent = 'Paused';
        pauseResumeBtn.innerHTML = '<i class="fas fa-play"></i>';
        break;
        
      case 'stopped':
        voiceToggle.innerHTML = '<i class="fas fa-microphone"></i> <span>Start Dictation</span>';
        voiceToggle.classList.remove('recording');
        voiceStatus.style.display = 'none';
        
        if (fab) {
          fab.classList.remove('recording');
          fab.innerHTML = '<i class="fas fa-microphone"></i>';
        }
        break;
    }
  }

  // Handle recognition errors
  handleRecognitionError(error) {
    let message = '';
    
    switch (error) {
      case 'not-allowed':
      case 'permission-denied':
        message = 'Microphone permission denied. Please allow microphone access.';
        break;
      case 'audio-capture':
        message = 'No microphone found. Please connect a microphone.';
        break;
      case 'network':
        message = 'Network error occurred. Please check your connection.';
        break;
      case 'no-speech':
        message = 'No speech detected. Please try again.';
        break;
      case 'aborted':
        message = 'Listening aborted.';
        break;
      default:
        message = 'Error occurred: ' + error;
    }
    
    this.showNotification(message, 'error');
    this.updateUIState('stopped');
  }

  // Show notification
  showNotification(message, type = 'info') {
    // Create notification element
    const notification = document.createElement('div');
    notification.className = `voice-notification ${type}`;
    notification.textContent = message;
    notification.style.cssText = `
      position: fixed;
      bottom: 100px;
      left: 50%;
      transform: translateX(-50%);
      padding: 12px 24px;
      background: ${type === 'error' ? '#FF3B30' : type === 'success' ? '#34C759' : '#007AFF'};
      color: white;
      border-radius: 25px;
      z-index: 1000;
      box-shadow: 0 4px 15px rgba(0,0,0,0.2);
      animation: slideUp 0.3s ease;
      max-width: 80%;
      text-align: center;
    `;
    
    document.body.appendChild(notification);
    
    // Remove after 3 seconds
    setTimeout(() => {
      notification.style.animation = 'slideDown 0.3s ease';
      setTimeout(() => {
        if (notification.parentNode) {
          document.body.removeChild(notification);
        }
      }, 300);
    }, 3000);
  }

  // Show voice command feedback
  showVoiceCommand(command) {
    const commandDisplay = document.createElement('div');
    commandDisplay.className = 'voice-command-display';
    commandDisplay.textContent = `"${command}"`;
    commandDisplay.style.cssText = `
      position: fixed;
      bottom: 150px;
      left: 50%;
      transform: translateX(-50%);
      padding: 8px 16px;
      background: rgba(0,0,0,0.8);
      color: white;
      border-radius: 20px;
      z-index: 999;
      font-size: 14px;
      animation: fadeInOut 2s ease;
    `;
    
    document.body.appendChild(commandDisplay);
    
    setTimeout(() => {
      if (commandDisplay.parentNode) {
        document.body.removeChild(commandDisplay);
      }
    }, 2000);
  }

  // Show voice feedback
  showVoiceFeedback(message) {
    this.showNotification(message, 'success');
  }

  // Show voice commands help
  showVoiceCommands() {
    const voiceAssistant = document.getElementById('voice-assistant');
    if (voiceAssistant) {
      voiceAssistant.style.display = 'block';
      setTimeout(() => {
        voiceAssistant.style.display = 'none';
      }, 5000);
    }
  }

  // Show unsupported message
  showUnsupportedMessage() {
    const voiceToggle = document.getElementById('voice-toggle');
    if (voiceToggle) {
      voiceToggle.innerHTML = '<i class="fas fa-microphone-slash"></i> <span>Voice Not Supported</span>';
      voiceToggle.disabled = true;
      voiceToggle.style.opacity = '0.5';
    }
    
    this.showNotification('Voice recognition is not supported in your browser. Please use Chrome, Edge, or Safari.', 'error');
  }

  // Show microphone permission message
  showMicrophonePermissionMessage() {
    this.showNotification('Please allow microphone access to use voice features.', 'error');
  }
}

// Initialize voice recognition when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  window.voiceToText = new VoiceToText();
});

// Export for other modules
if (typeof module !== 'undefined') {
  module.exports = VoiceToText;
}