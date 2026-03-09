import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

class CourseDatabase {
  constructor(dbPath = './database.db') {
    this.db = new Database(dbPath);
    this.db.pragma('journal_mode = WAL');
    this.initializeTables();
  }

  initializeTables() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS modules (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        url TEXT UNIQUE,
        courseUrl TEXT,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS documents (
        id TEXT PRIMARY KEY,
        moduleId TEXT,
        title TEXT NOT NULL,
        url TEXT UNIQUE,
        type TEXT,
        rawContent TEXT,
        summary TEXT,
        embedding TEXT,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (moduleId) REFERENCES modules(id)
      );

      CREATE TABLE IF NOT EXISTS videos (
        id TEXT PRIMARY KEY,
        moduleId TEXT,
        title TEXT NOT NULL,
        url TEXT UNIQUE,
        description TEXT,
        summary TEXT,
        transcript TEXT,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (moduleId) REFERENCES modules(id)
      );

      CREATE TABLE IF NOT EXISTS indexMetadata (
        key TEXT PRIMARY KEY,
        value TEXT,
        updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS conversations (
        id TEXT PRIMARY KEY,
        question TEXT,
        answer TEXT,
        sources TEXT,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE INDEX IF NOT EXISTS idx_doc_module ON documents(moduleId);
      CREATE INDEX IF NOT EXISTS idx_video_module ON videos(moduleId);
    `);
  }

  addModule(id, title, url, courseUrl) {
    const stmt = this.db.prepare(`
      INSERT OR REPLACE INTO modules (id, title, url, courseUrl)
      VALUES (?, ?, ?, ?)
    `);
    stmt.run(id, title, url, courseUrl);
  }

  getModules() {
    const stmt = this.db.prepare('SELECT * FROM modules');
    return stmt.all();
  }

  addDocument(id, moduleId, title, url, type, rawContent, summary) {
    const stmt = this.db.prepare(`
      INSERT OR REPLACE INTO documents (id, moduleId, title, url, type, rawContent, summary)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(id, moduleId, title, url, type, rawContent, summary);
  }

  getDocuments(moduleId = null) {
    if (moduleId) {
      const stmt = this.db.prepare('SELECT * FROM documents WHERE moduleId = ?');
      return stmt.all(moduleId);
    }
    const stmt = this.db.prepare('SELECT * FROM documents');
    return stmt.all();
  }

  searchDocuments(query) {
    const stmt = this.db.prepare(`
      SELECT * FROM documents 
      WHERE title LIKE ? OR summary LIKE ? OR rawContent LIKE ?
      LIMIT 20
    `);
    const searchTerm = `%${query}%`;
    return stmt.all(searchTerm, searchTerm, searchTerm);
  }

  addVideo(id, moduleId, title, url, description, summary) {
    const stmt = this.db.prepare(`
      INSERT OR REPLACE INTO videos (id, moduleId, title, url, description, summary)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    stmt.run(id, moduleId, title, url, description, summary);
  }

  getVideos(moduleId = null) {
    if (moduleId) {
      const stmt = this.db.prepare('SELECT * FROM videos WHERE moduleId = ?');
      return stmt.all(moduleId);
    }
    const stmt = this.db.prepare('SELECT * FROM videos');
    return stmt.all();
  }

  setMetadata(key, value) {
    const stmt = this.db.prepare(`
      INSERT OR REPLACE INTO indexMetadata (key, value)
      VALUES (?, ?)
    `);
    stmt.run(key, value);
  }

  getMetadata(key) {
    const stmt = this.db.prepare('SELECT value FROM indexMetadata WHERE key = ?');
    const result = stmt.get(key);
    return result ? result.value : null;
  }

  addConversation(id, question, answer, sources) {
    const stmt = this.db.prepare(`
      INSERT INTO conversations (id, question, answer, sources)
      VALUES (?, ?, ?, ?)
    `);
    stmt.run(id, question, answer, JSON.stringify(sources));
  }

  getConversations() {
    const stmt = this.db.prepare('SELECT * FROM conversations ORDER BY createdAt DESC');
    return stmt.all();
  }

  getAllContent() {
    const modules = this.getModules();
    const documents = this.getDocuments();
    const videos = this.getVideos();
    return { modules, documents, videos };
  }

  close() {
    this.db.close();
  }
}

export default CourseDatabase;
