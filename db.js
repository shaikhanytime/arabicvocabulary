    const initSqlJs = require('sql.js');
    const fs = require('fs');
    const path = require('path');

    const DB_PATH = path.join(__dirname, 'database.db');

    let db = null;

    /**
     * Initialize the database connection and create tables if they don't exist
     */
    async function initializeDatabase() {
        try {
            // Initialize SQL.js
            const SQL = await initSqlJs();
            
            // Check if database file exists
            if (fs.existsSync(DB_PATH)) {
                // Load existing database
                const fileBuffer = fs.readFileSync(DB_PATH);
                db = new SQL.Database(fileBuffer);
                console.log('[DB] Loaded existing database from', DB_PATH);
            } else {
                // Create new database
                db = new SQL.Database();
                console.log('[DB] Created new database');
            }
            
            // Create tables
            createTables();
            
            // Save database to file
            saveDatabase();
            
            console.log('[DB] Database initialized successfully');
            return db;
        } catch (error) {
            console.error('[DB] Error initializing database:', error);
            throw error;
        }
    }

    /**
     * Create all required tables
     */
    function createTables() {
        // Create users table
        db.run(`
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                email TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        `);
        console.log('[DB] Table "users" created/verified');

        // Create vocabulary table
        db.run(`
            CREATE TABLE IF NOT EXISTS vocabulary (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                arabic_word TEXT NOT NULL,
                meaning TEXT NOT NULL,
                status TEXT DEFAULT 'Learning' CHECK(status IN ('Learning', 'Partial', 'Learned')),
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            )
        `);
        console.log('[DB] Table "vocabulary" created/verified');

        // Create progress table
        db.run(`
            CREATE TABLE IF NOT EXISTS progress (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                vocab_id INTEGER NOT NULL,
                last_reviewed DATETIME DEFAULT CURRENT_TIMESTAMP,
                correct_count INTEGER DEFAULT 0,
                wrong_count INTEGER DEFAULT 0,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                FOREIGN KEY (vocab_id) REFERENCES vocabulary(id) ON DELETE CASCADE
            )
        `);
        console.log('[DB] Table "progress" created/verified');
    }

    /**
     * Save database to file
     */
    function saveDatabase() {
        try {
            const data = db.export();
            const buffer = Buffer.from(data);
            fs.writeFileSync(DB_PATH, buffer);
            console.log('[DB] Database saved to', DB_PATH);
        } catch (error) {
            console.error('[DB] Error saving database:', error);
            throw error;
        }
    }

    /**
     * Get the database instance
     */
    function getDb() {
        return db;
    }

    /**
     * Close the database connection
     */
    function closeDatabase() {
        if (db) {
            saveDatabase();
            db.close();
            db = null;
            console.log('[DB] Database connection closed');
        }
    }

    /**
     * Check if email already exists in the database
     * @param {string} email - Email to check
     * @returns {boolean} - True if email exists
     */
    function emailExists(email) {
        const stmt = db.prepare('SELECT id FROM users WHERE email = ?');
        stmt.bind([email]);
        const exists = stmt.step();
        stmt.free();
        return exists;
    }

    /**
     * Create a new user
     * @param {string} name - User's name
     * @param {string} email - User's email
     * @param {string} passwordHash - Hashed password
     * @returns {object} - Created user object
     */
    function createUser(name, email, passwordHash) {
        const stmt = db.prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)');
        stmt.run([name, email, passwordHash]);
        stmt.free();
        
        // Get the created user
        const userStmt = db.prepare('SELECT id, name, email, created_at FROM users WHERE email = ?');
        userStmt.bind([email]);
        userStmt.step();
        const user = userStmt.getAsObject();
        userStmt.free();
        
        saveDatabase();
        return user;
    }

    /**
     * Find user by email
     * @param {string} email - User's email
     * @returns {object|null} - User object or null
     */
    function findUserByEmail(email) {
        const stmt = db.prepare('SELECT id, name, email, password_hash, created_at FROM users WHERE email = ?');
        stmt.bind([email]);
        if (stmt.step()) {
            const user = stmt.getAsObject();
            stmt.free();
            return user;
        }
        stmt.free();
        return null;
    }

    /**
     * Find user by ID
     * @param {number} id - User's ID
     * @returns {object|null} - User object or null
     */
    function findUserById(id) {
        const stmt = db.prepare('SELECT id, name, email, created_at FROM users WHERE id = ?');
        stmt.bind([id]);
        if (stmt.step()) {
            const user = stmt.getAsObject();
            stmt.free();
            return user;
        }
        stmt.free();
        return null;
    }

    /**
     * Create vocabulary for a user
     * @param {number} userId - User's ID
     * @param {string} arabicWord - Arabic word
     * @param {string} meaning - Meaning in English
     * @param {string} status - Learning status
     * @returns {object} - Created vocabulary object
     */
    function createVocabulary(userId, arabicWord, meaning, status) {
        const checkStmt = db.prepare(`
            SELECT id 
            FROM vocabulary 
            WHERE user_id = ? 
            AND arabic_word = ? 
            AND meaning = ?
        `);

        checkStmt.bind([userId, arabicWord, meaning]);

        if (checkStmt.step()) {
            checkStmt.free();
            throw new Error("Vocabulary already exists");
        }

        checkStmt.free();

        const stmt = db.prepare(`
            INSERT INTO vocabulary (user_id, arabic_word, meaning, status)
            VALUES (?, ?, ?, ?)
        `);

        stmt.run([userId, arabicWord, meaning, status]);
        stmt.free();

        saveDatabase();

        // Get the created vocabulary
        const vocabStmt = db.prepare('SELECT * FROM vocabulary WHERE user_id = ? ORDER BY id DESC LIMIT 1');
        vocabStmt.bind([userId]);
        vocabStmt.step();
        const vocab = vocabStmt.getAsObject();
        vocabStmt.free();

        return vocab;

    }

    /**
     * Get all vocabulary for a user
     * @param {number} userId - User's ID
     * @returns {array} - Array of vocabulary objects
     */
    function getVocabularyByUserId(userId) {
        const vocabList = [];
        const stmt = db.prepare('SELECT * FROM vocabulary WHERE user_id = ? ORDER BY created_at DESC');
        stmt.bind([userId]);
        while (stmt.step()) {
            vocabList.push(stmt.getAsObject());
        }
        stmt.free();
        return vocabList;
    }

    /**
     * Update vocabulary status
     * @param {number} id - Vocabulary ID
     * @param {number} userId - User's ID (for security)
     * @param {string} status - New status
     * @returns {boolean} - True if updated
     */
    function updateVocabulary(id, userId, status) {
        const stmt = db.prepare('UPDATE vocabulary SET status = ? WHERE id = ? AND user_id = ?');
        stmt.run([status, id, userId]);
        stmt.free();
        saveDatabase();
        return true;
    }

    /**
     * Delete vocabulary
     * @param {number} id - Vocabulary ID
     * @param {number} userId - User's ID (for security)
     * @returns {boolean} - True if deleted
     */
    function deleteVocabulary(id, userId) {
        const stmt = db.prepare('DELETE FROM vocabulary WHERE id = ? AND user_id = ?');
        stmt.run([id, userId]);
        stmt.free();
        saveDatabase();
        return true;
    }

    module.exports = {
        initializeDatabase,
        getDb,
        saveDatabase,
        closeDatabase,
        emailExists,
        createUser,
        findUserByEmail,
        findUserById,
        createVocabulary,
        getVocabularyByUserId,
        updateVocabulary,
        deleteVocabulary
    };
