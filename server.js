const express = require('express');
const path = require('path');
const { initializeDatabase, closeDatabase, createVocabulary, getVocabularyByUserId, updateVocabulary, deleteVocabulary } = require('./db');

const PORT = process.env.PORT || 3000;
const app = express();

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static files
app.use(express.static(__dirname));

// Root route
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

// Default user ID for single-user mode (no authentication)
const DEFAULT_USER_ID = 1;

// Vocabulary endpoints

// POST /api/words - Add new vocabulary
app.post('/api/words', (req, res) => {
    try {
        console.log('[DEBUG] Request body:', req.body);
        
        const { english, arabic, state, category, note } = req.body;
        
        // Map request fields to database fields
        const meaning = english;
        const arabicWord = arabic;
        // Capitalize first letter to match database constraint
        const status = (state || 'learning').charAt(0).toUpperCase() + (state || 'learning').slice(1);
        
        console.log('[DEBUG] Insert attempt:', arabicWord, meaning, status);
        
        const vocab = createVocabulary(DEFAULT_USER_ID, arabicWord, meaning, status);
        
        res.status(201).json(vocab);
    } catch (error) {
        console.error('[Server] Error creating vocabulary:', error.message);
        res.status(400).json({ error: error.message });
    }
});

// GET /api/words - Get all vocabulary
app.get('/api/words', (req, res) => {
    const vocabList = getVocabularyByUserId(DEFAULT_USER_ID);
    
    res.json(vocabList);
});

// PUT /api/words/:id - Update vocabulary status
app.put('/api/words/:id', (req, res) => {
    const { id } = req.params;
    const { state } = req.body;
    
    // Capitalize first letter to match database constraint
    const status = state.charAt(0).toUpperCase() + state.slice(1);
    
    updateVocabulary(id, DEFAULT_USER_ID, status);
    
    res.json({ message: 'Vocabulary updated successfully' });
});

// DELETE /api/words/:id - Delete vocabulary
app.delete('/api/words/:id', (req, res) => {
    const { id } = req.params;
    
    deleteVocabulary(id, DEFAULT_USER_ID);
    
    res.json({ message: 'Vocabulary deleted successfully' });
});

// Health check endpoint
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', message: 'Server is running' });
});

// API Routes placeholder
app.get('/api/status', (req, res) => {
    res.json({ 
        status: 'ready',
        database: 'initialized'
    });
});

// Start server and initialize database
async function startServer() {
    try {
        console.log('[Server] Initializing database...');
        await initializeDatabase();
        console.log('[Server] Database ready');
        
        app.listen(PORT, () => {
            console.log(`[Server] Server running on http://localhost:${PORT}`);
            console.log(`[Server] Health check: http://localhost:${PORT}/api/health`);
        });
    } catch (error) {
        console.error('[Server] Failed to start:', error);
        process.exit(1);
    }
}

// Graceful shutdown
process.on('SIGINT', () => {
    console.log('[Server] Shutting down...');
    closeDatabase();
    process.exit(0);
});

process.on('SIGTERM', () => {
    console.log('[Server] Shutting down...');
    closeDatabase();
    process.exit(0);
});

// Start the server
startServer();
