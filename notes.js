// Note Management Module with IndexedDB
class NotesManager {
  constructor() {
    this.db = null;
    this.currentUser = null;
    this.currentNote = null;
    this.autoSaveTimeout = null;
    this.AUTO_SAVE_DELAY = 2000; // 2 seconds
    this.init();
  }

  async init(userId = null) {
    this.currentUser = userId;
    await this.initDB();
    await this.loadFolders();
    await this.loadTags();
    await this.loadNotes();
    this.setupEventListeners();
  }

  // Initialize IndexedDB
  async initDB() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open('VoiceNotesDB', 2);
      
      request.onerror = (event) => {
        console.error('IndexedDB error:', event.target.error);
        reject(event.target.error);
      };
      
      request.onsuccess = (event) => {
        this.db = event.target.result;
        console.log('IndexedDB initialized successfully');
        resolve();
      };
      
      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        
        // Create notes store
        if (!db.objectStoreNames.contains('notes')) {
          const notesStore = db.createObjectStore('notes', { keyPath: 'id' });
          notesStore.createIndex('userId', 'userId', { unique: false });
          notesStore.createIndex('folderId', 'folderId', { unique: false });
          notesStore.createIndex('createdAt', 'createdAt', { unique: false });
          notesStore.createIndex('updatedAt', 'updatedAt', { unique: false });
          notesStore.createIndex('pinned', 'pinned', { unique: false });
          notesStore.createIndex('archived', 'archived', { unique: false });
        }
        
        // Create folders store
        if (!db.objectStoreNames.contains('folders')) {
          const foldersStore = db.createObjectStore('folders', { keyPath: 'id' });
          foldersStore.createIndex('userId', 'userId', { unique: false });
        }
        
        // Create tags store
        if (!db.objectStoreNames.contains('tags')) {
          const tagsStore = db.createObjectStore('tags', { keyPath: 'id' });
          tagsStore.createIndex('userId', 'userId', { unique: false });
        }
        
        // Create noteTags store (many-to-many relationship)
        if (!db.objectStoreNames.contains('noteTags')) {
          const noteTagsStore = db.createObjectStore('noteTags', { keyPath: ['noteId', 'tagId'] });
          noteTagsStore.createIndex('noteId', 'noteId', { unique: false });
          noteTagsStore.createIndex('tagId', 'tagId', { unique: false });
        }
        
        // Create preferences store
        if (!db.objectStoreNames.contains('preferences')) {
          db.createObjectStore('preferences', { keyPath: 'userId' });
        }
      };
    });
  }

  // Create a new note
  async createNote(noteData = {}) {
    if (!this.currentUser) throw new Error('User not authenticated');
    
    const note = {
      id: this.generateId(),
      userId: this.currentUser,
      title: noteData.title || 'Untitled Note',
      content: noteData.content || '',
      folderId: noteData.folderId || null,
      tags: noteData.tags || [],
      pinned: noteData.pinned || false,
      archived: noteData.archived || false,
      voiceNote: noteData.voiceNote || false,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      color: noteData.color || null,
      wordCount: 0
    };
    
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(['notes'], 'readwrite');
      const store = transaction.objectStore('notes');
      
      const request = store.add(note);
      
      request.onsuccess = async () => {
        // Add tags if provided
        if (note.tags.length > 0) {
          await this.addTagsToNote(note.id, note.tags);
        }
        
        this.currentNote = note;
        await this.loadNotes();
        this.renderNoteInEditor(note);
        resolve(note);
      };
      
      request.onerror = (event) => {
        reject(event.target.error);
      };
    });
  }

  // Update an existing note
  async updateNote(noteId, updates) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(['notes'], 'readwrite');
      const store = transaction.objectStore('notes');
      
      const getRequest = store.get(noteId);
      
      getRequest.onsuccess = (event) => {
        const note = event.target.result;
        if (!note) {
          reject(new Error('Note not found'));
          return;
        }
        
        // Update fields
        const updatedNote = {
          ...note,
          ...updates,
          updatedAt: Date.now()
        };
        
        // Calculate word count
        const textContent = this.stripHtml(updatedNote.content);
        updatedNote.wordCount = textContent.split(/\s+/).filter(word => word.length > 0).length;
        
        const putRequest = store.put(updatedNote);
        
        putRequest.onsuccess = () => {
          this.currentNote = updatedNote;
          this.updateNoteInList(updatedNote);
          resolve(updatedNote);
        };
        
        putRequest.onerror = (event) => {
          reject(event.target.error);
        };
      };
      
      getRequest.onerror = (event) => {
        reject(event.target.error);
      };
    });
  }

  // Auto-save current note
  autoSaveNote() {
    if (!this.currentNote) return;
    
    clearTimeout(this.autoSaveTimeout);
    
    this.autoSaveTimeout = setTimeout(async () => {
      try {
        const title = document.getElementById('note-title')?.value || 'Untitled Note';
        const content = document.getElementById('rich-text-editor')?.innerHTML || '';
        
        await this.updateNote(this.currentNote.id, {
          title,
          content
        });
        
        this.updateSaveStatus('Saved', 'success');
      } catch (error) {
        console.error('Auto-save failed:', error);
        this.updateSaveStatus('Save failed', 'error');
      }
    }, this.AUTO_SAVE_DELAY);
    
    this.updateSaveStatus('Saving...', 'saving');
  }

  // Delete a note
  async deleteNote(noteId) {
    if (!confirm('Are you sure you want to delete this note?')) return;
    
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(['notes', 'noteTags'], 'readwrite');
      const notesStore = transaction.objectStore('notes');
      const noteTagsStore = transaction.objectStore('noteTags');
      
      // Delete the note
      const deleteRequest = notesStore.delete(noteId);
      
      deleteRequest.onsuccess = async () => {
        // Delete associated tags
        const index = noteTagsStore.index('noteId');
        const range = IDBKeyRange.only(noteId);
        const cursorRequest = index.openCursor(range);
        
        cursorRequest.onsuccess = (event) => {
          const cursor = event.target.result;
          if (cursor) {
            noteTagsStore.delete(cursor.primaryKey);
            cursor.continue();
          }
        };
        
        if (this.currentNote?.id === noteId) {
          this.currentNote = null;
          this.clearEditor();
        }
        
        await this.loadNotes();
        resolve();
      };
      
      deleteRequest.onerror = (event) => {
        reject(event.target.error);
      };
    });
  }

  // Load notes for current user
  async loadNotes(filters = {}) {
    if (!this.currentUser) return [];
    
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(['notes'], 'readonly');
      const store = transaction.objectStore('notes');
      const index = store.index('userId');
      const range = IDBKeyRange.only(this.currentUser);
      
      const request = index.openCursor(range);
      const notes = [];
      
      request.onsuccess = (event) => {
        const cursor = event.target.result;
        if (cursor) {
          const note = cursor.value;
          
          // Apply filters
          let include = true;
          
          if (filters.folderId && note.folderId !== filters.folderId) {
            include = false;
          }
          
          if (filters.pinned && !note.pinned) {
            include = false;
          }
          
          if (filters.archived && !note.archived) {
            include = false;
          }
          
          if (filters.voiceNote && !note.voiceNote) {
            include = false;
          }
          
          if (filters.search) {
            const searchTerm = filters.search.toLowerCase();
            const titleMatch = note.title.toLowerCase().includes(searchTerm);
            const contentMatch = this.stripHtml(note.content).toLowerCase().includes(searchTerm);
            
            if (!titleMatch && !contentMatch) {
              include = false;
            }
          }
          
          if (include) {
            notes.push(note);
          }
          
          cursor.continue();
        } else {
          // Sort notes
          notes.sort((a, b) => {
            if (filters.sort === 'created') {
              return b.createdAt - a.createdAt;
            } else if (filters.sort === 'updated') {
              return b.updatedAt - a.updatedAt;
            } else if (filters.sort === 'title') {
              return a.title.localeCompare(b.title);
            }
            // Default: pinned first, then by updated date
            if (a.pinned && !b.pinned) return -1;
            if (!a.pinned && b.pinned) return 1;
            return b.updatedAt - a.updatedAt;
          });
          
          this.renderNotesList(notes);
          resolve(notes);
        }
      };
      
      request.onerror = (event) => {
        reject(event.target.error);
      };
    });
  }

  // Load folders for current user
  async loadFolders() {
    if (!this.currentUser) return [];
    
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(['folders'], 'readonly');
      const store = transaction.objectStore('folders');
      const index = store.index('userId');
      const range = IDBKeyRange.only(this.currentUser);
      
      const request = index.openCursor(range);
      const folders = [];
      
      request.onsuccess = (event) => {
        const cursor = event.target.result;
        if (cursor) {
          folders.push(cursor.value);
          cursor.continue();
        } else {
          this.renderFoldersList(folders);
          resolve(folders);
        }
      };
      
      request.onerror = (event) => {
        reject(event.target.error);
      };
    });
  }

  // Load tags for current user
  async loadTags() {
    if (!this.currentUser) return [];
    
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(['tags'], 'readonly');
      const store = transaction.objectStore('tags');
      const index = store.index('userId');
      const range = IDBKeyRange.only(this.currentUser);
      
      const request = index.openCursor(range);
      const tags = [];
      
      request.onsuccess = (event) => {
        const cursor = event.target.result;
        if (cursor) {
          tags.push(cursor.value);
          cursor.continue();
        } else {
          this.renderTagsList(tags);
          resolve(tags);
        }
      };
      
      request.onerror = (event) => {
        reject(event.target.error);
      };
    });
  }

  // Add tags to a note
  async addTagsToNote(noteId, tags) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(['noteTags', 'tags'], 'readwrite');
      const noteTagsStore = transaction.objectStore('noteTags');
      const tagsStore = transaction.objectStore('tags');
      
      // First, ensure tags exist
      const tagPromises = tags.map(tagName => {
        return new Promise((resolveTag) => {
          // Check if tag exists
          const index = tagsStore.index('name');
          const request = index.get([this.currentUser, tagName]);
          
          request.onsuccess = (event) => {
            let tagId;
            if (event.target.result) {
              tagId = event.target.result.id;
              resolveTag(tagId);
            } else {
              // Create new tag
              const newTag = {
                id: this.generateId(),
                userId: this.currentUser,
                name: tagName,
                color: this.generateColor(),
                createdAt: Date.now()
              };
              
              const addRequest = tagsStore.add(newTag);
              addRequest.onsuccess = () => {
                resolveTag(newTag.id);
              };
              addRequest.onerror = () => resolveTag(null);
            }
          };
        });
      });
      
      Promise.all(tagPromises).then(tagIds => {
        // Add note-tag relationships
        tagIds.filter(id => id).forEach(tagId => {
          noteTagsStore.add({
            noteId: noteId,
            tagId: tagId
          });
        });
        
        resolve();
      });
    });
  }

  // Render notes list
  renderNotesList(notes) {
    const notesList = document.getElementById('notes-list');
    if (!notesList) return;
    
    notesList.innerHTML = '';
    
    notes.forEach(note => {
      const noteElement = this.createNoteElement(note);
      notesList.appendChild(noteElement);
    });
  }

  // Create note element
  createNoteElement(note) {
    const element = document.createElement('div');
    element.className = `note-item ${this.currentNote?.id === note.id ? 'active' : ''}`;
    element.dataset.noteId = note.id;
    
    const preview = this.stripHtml(note.content).substring(0, 100);
    const created = new Date(note.createdAt).toLocaleDateString();
    const updated = new Date(note.updatedAt).toLocaleDateString();
    
    element.innerHTML = `
      <div class="note-item-header">
        <div class="note-item-title">
          ${note.pinned ? '<i class="fas fa-thumbtack note-pinned"></i> ' : ''}
          ${this.escapeHtml(note.title) || 'Untitled Note'}
        </div>
      </div>
      <div class="note-item-preview">${this.escapeHtml(preview)}</div>
      <div class="note-item-footer">
        <div class="note-tags">
          ${note.voiceNote ? '<span class="note-tag"><i class="fas fa-microphone"></i> Voice</span>' : ''}
          ${note.tags.slice(0, 2).map(tag => 
            `<span class="note-tag">${this.escapeHtml(tag)}</span>`
          ).join('')}
          ${note.tags.length > 2 ? `<span class="note-tag">+${note.tags.length - 2}</span>` : ''}
        </div>
        <div class="note-date">${updated === created ? created : updated}</div>
      </div>
    `;
    
    // Add click event
    element.addEventListener('click', () => this.loadNoteForEditing(note.id));
    
    return element;
  }

  // Load note for editing
  async loadNoteForEditing(noteId) {
    try {
      const note = await this.getNote(noteId);
      if (!note) return;
      
      this.currentNote = note;
      this.renderNoteInEditor(note);
      
      // Update active state in list
      document.querySelectorAll('.note-item').forEach(item => {
        item.classList.remove('active');
        if (item.dataset.noteId === noteId) {
          item.classList.add('active');
        }
      });
    } catch (error) {
      console.error('Error loading note:', error);
    }
  }

  // Render note in editor
  renderNoteInEditor(note) {
    const titleInput = document.getElementById('note-title');
    const editor = document.getElementById('rich-text-editor');
    const createdDate = document.getElementById('created-date');
    const modifiedDate = document.getElementById('modified-date');
    const pinBtn = document.getElementById('pin-btn');
    const archiveBtn = document.getElementById('archive-btn');
    
    if (titleInput) titleInput.value = note.title;
    if (editor) editor.innerHTML = note.content;
    if (createdDate) {
      createdDate.textContent = `Created: ${new Date(note.createdAt).toLocaleString()}`;
    }
    if (modifiedDate) {
      modifiedDate.textContent = `Modified: ${new Date(note.updatedAt).toLocaleString()}`;
    }
    
    // Update button states
    if (pinBtn) {
      pinBtn.innerHTML = note.pinned 
        ? '<i class="fas fa-thumbtack"></i>' 
        : '<i class="far fa-thumbtack"></i>';
      pinBtn.classList.toggle('active', note.pinned);
    }
    
    if (archiveBtn) {
      archiveBtn.innerHTML = note.archived 
        ? '<i class="fas fa-archive"></i>' 
        : '<i class="far fa-archive"></i>';
      archiveBtn.classList.toggle('active', note.archived);
    }
    
    // Render tags
    this.renderEditorTags(note.tags);
  }

  // Render tags in editor
  renderEditorTags(tags) {
    const tagsContainer = document.getElementById('editor-tags');
    if (!tagsContainer) return;
    
    tagsContainer.innerHTML = '';
    
    tags.forEach(tag => {
      const tagElement = document.createElement('div');
      tagElement.className = 'editor-tag';
      tagElement.innerHTML = `
        <span>${this.escapeHtml(tag)}</span>
        <button class="remove-tag" data-tag="${this.escapeHtml(tag)}">
          <i class="fas fa-times"></i>
        </button>
      `;
      tagsContainer.appendChild(tagElement);
    });
    
    // Add input for new tag
    const inputElement = document.createElement('div');
    inputElement.className = 'editor-tag';
    inputElement.innerHTML = `
      <input type="text" placeholder="Add tag..." id="new-tag-input">
      <button id="add-tag-btn">
        <i class="fas fa-plus"></i>
      </button>
    `;
    tagsContainer.appendChild(inputElement);
    
    // Add event listeners
    document.querySelectorAll('.remove-tag').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const tag = e.target.closest('.remove-tag').dataset.tag;
        this.removeTagFromCurrentNote(tag);
      });
    });
    
    const addTagBtn = document.getElementById('add-tag-btn');
    const newTagInput = document.getElementById('new-tag-input');
    
    if (addTagBtn && newTagInput) {
      addTagBtn.addEventListener('click', () => {
        const tag = newTagInput.value.trim();
        if (tag) {
          this.addTagToCurrentNote(tag);
          newTagInput.value = '';
        }
      });
      
      newTagInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
          const tag = newTagInput.value.trim();
          if (tag) {
            this.addTagToCurrentNote(tag);
            newTagInput.value = '';
          }
        }
      });
    }
  }

  // Add tag to current note
  async addTagToCurrentNote(tag) {
    if (!this.currentNote) return;
    
    const tags = [...this.currentNote.tags, tag];
    await this.updateNote(this.currentNote.id, { tags });
    this.renderEditorTags(tags);
  }

  // Remove tag from current note
  async removeTagFromCurrentNote(tag) {
    if (!this.currentNote) return;
    
    const tags = this.currentNote.tags.filter(t => t !== tag);
    await this.updateNote(this.currentNote.id, { tags });
    this.renderEditorTags(tags);
  }

  // Get note by ID
  async getNote(noteId) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(['notes'], 'readonly');
      const store = transaction.objectStore('notes');
      
      const request = store.get(noteId);
      
      request.onsuccess = (event) => {
        resolve(event.target.result);
      };
      
      request.onerror = (event) => {
        reject(event.target.error);
      };
    });
  }

  // Update note in list
  updateNoteInList(note) {
    const noteElement = document.querySelector(`.note-item[data-note-id="${note.id}"]`);
    if (noteElement) {
      const newElement = this.createNoteElement(note);
      noteElement.replaceWith(newElement);
    }
  }

  // Clear editor
  clearEditor() {
    const titleInput = document.getElementById('note-title');
    const editor = document.getElementById('rich-text-editor');
    const tagsContainer = document.getElementById('editor-tags');
    
    if (titleInput) titleInput.value = '';
    if (editor) editor.innerHTML = '<p>Start typing or click the microphone to dictate...</p>';
    if (tagsContainer) tagsContainer.innerHTML = '';
    
    document.getElementById('created-date').textContent = 'Created: --';
    document.getElementById('modified-date').textContent = 'Modified: --';
  }

  // Render folders list
  renderFoldersList(folders) {
    const foldersList = document.getElementById('folders-list');
    if (!foldersList) return;
    
    // Add default folders
    const allFolders = [
      { id: 'all', name: 'All Notes', icon: 'fas fa-sticky-note', count: 0 },
      ...folders
    ];
    
    foldersList.innerHTML = allFolders.map(folder => `
      <div class="folder-item" data-folder-id="${folder.id}">
        <div class="folder-info">
          <i class="${folder.icon || 'fas fa-folder'}"></i>
          <span>${this.escapeHtml(folder.name)}</span>
        </div>
        <span class="folder-count">${folder.count || 0}</span>
      </div>
    `).join('');
  }

  // Render tags list
  renderTagsList(tags) {
    const tagsContainer = document.getElementById('tags-container');
    if (!tagsContainer) return;
    
    tagsContainer.innerHTML = tags.map(tag => `
      <div class="tag-item" data-tag="${this.escapeHtml(tag.name)}">
        <span>${this.escapeHtml(tag.name)}</span>
      </div>
    `).join('');
  }

  // Update save status
  updateSaveStatus(text, status) {
    const saveStatus = document.getElementById('auto-save-status');
    if (!saveStatus) return;
    
    saveStatus.textContent = text;
    saveStatus.className = `save-status ${status}`;
  }

  // Setup event listeners
  setupEventListeners() {
    // Title input
    const titleInput = document.getElementById('note-title');
    if (titleInput) {
      titleInput.addEventListener('input', () => this.autoSaveNote());
    }
    
    // Editor content
    const editor = document.getElementById('rich-text-editor');
    if (editor) {
      editor.addEventListener('input', () => this.autoSaveNote());
    }
    
    // New note button
    const newNoteBtn = document.getElementById('new-note-btn');
    if (newNoteBtn) {
      newNoteBtn.addEventListener('click', () => this.createNote());
    }
    
    // Pin button
    const pinBtn = document.getElementById('pin-btn');
    if (pinBtn) {
      pinBtn.addEventListener('click', async () => {
        if (this.currentNote) {
          const pinned = !this.currentNote.pinned;
          await this.updateNote(this.currentNote.id, { pinned });
          pinBtn.innerHTML = pinned 
            ? '<i class="fas fa-thumbtack"></i>' 
            : '<i class="far fa-thumbtack"></i>';
          pinBtn.classList.toggle('active', pinned);
        }
      });
    }
    
    // Archive button
    const archiveBtn = document.getElementById('archive-btn');
    if (archiveBtn) {
      archiveBtn.addEventListener('click', async () => {
        if (this.currentNote) {
          const archived = !this.currentNote.archived;
          await this.updateNote(this.currentNote.id, { archived });
          archiveBtn.innerHTML = archived 
            ? '<i class="fas fa-archive"></i>' 
            : '<i class="far fa-archive"></i>';
          archiveBtn.classList.toggle('active', archived);
        }
      });
    }
    
    // Delete button
    const deleteBtn = document.getElementById('delete-note-btn');
    if (deleteBtn) {
      deleteBtn.addEventListener('click', async () => {
        if (this.currentNote) {
          await this.deleteNote(this.currentNote.id);
        }
      });
    }
    
    // Search input
    const searchInput = document.getElementById('search-input');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        this.loadNotes({ search: e.target.value });
      });
    }
    
    // Filters
    document.querySelectorAll('.filters-list li').forEach(item => {
      item.addEventListener('click', () => {
        document.querySelectorAll('.filters-list li').forEach(i => i.classList.remove('active'));
        item.classList.add('active');
        
        const filter = item.dataset.filter;
        const filters = {};
        
        if (filter === 'pinned') filters.pinned = true;
        if (filter === 'voice') filters.voiceNote = true;
        if (filter === 'archived') filters.archived = true;
        
        this.loadNotes(filters);
      });
    });
    
    // Toolbar buttons
    document.querySelectorAll('.toolbar-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const command = btn.dataset.command;
        this.executeEditorCommand(command);
      });
    });
    
    // Heading select
    const headingSelect = document.getElementById('heading-select');
    if (headingSelect) {
      headingSelect.addEventListener('change', (e) => {
        const format = e.target.value;
        this.executeEditorCommand('formatBlock', format);
      });
    }
  }

  // Execute editor command
  executeEditorCommand(command, value = null) {
    document.execCommand(command, false, value);
    document.getElementById('rich-text-editor').focus();
    this.autoSaveNote();
  }

  // Utility: Generate ID
  generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }

  // Utility: Strip HTML tags
  stripHtml(html) {
    const temp = document.createElement('div');
    temp.innerHTML = html;
    return temp.textContent || temp.innerText || '';
  }

  // Utility: Escape HTML
  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  // Utility: Generate color
  generateColor() {
    const colors = ['#FF6B6B', '#4ECDC4', '#FFD166', '#06D6A0', '#118AB2', '#EF476F', '#073B4C'];
    return colors[Math.floor(Math.random() * colors.length)];
  }
}

// Initialize notes manager when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  window.notesManager = new NotesManager();
});

// Export for other modules
if (typeof module !== 'undefined') {
  module.exports = NotesManager;
}