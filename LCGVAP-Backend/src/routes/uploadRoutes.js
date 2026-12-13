const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const authenticate = require('../middleware/authMiddleware');
const isAdmin = require('../middleware/adminMiddleware');
const crypto = require('crypto');
const logger = require('../utils/logger');
const { checkUploadedFiles, EXTENSION_FOR_MIME } = require('../middleware/uploadMiddleware');

// Random name plus an extension taken from the checked MIME type (never the client's filename).
const safeName = (file) => `${crypto.randomBytes(16).toString('hex')}${EXTENSION_FOR_MIME[file.mimetype] || '.bin'}`;

// Create uploads directories if they don't exist
const universitiesDir = path.join(__dirname, '../../uploads/universities');
const graduatesDir = path.join(__dirname, '../../uploads/graduates');

if (!fs.existsSync(universitiesDir)) {
    fs.mkdirSync(universitiesDir, { recursive: true });
}
if (!fs.existsSync(graduatesDir)) {
    fs.mkdirSync(graduatesDir, { recursive: true });
}

// Configure multer for universities file uploads
const storageUniversities = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, universitiesDir);
    },
    filename: (req, file, cb) => cb(null, safeName(file))
});

// Configure multer for graduates file uploads
const storageGraduates = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, graduatesDir);
    },
    filename: (req, file, cb) => cb(null, safeName(file))
});

// Common file filter for images
const fileFilter = (req, file, cb) => {
    const allowedMimes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    if (allowedMimes.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error('Only image files are allowed'));
    }
};

const uploadUniversities = multer({
    storage: storageUniversities,
    fileFilter: fileFilter,
    limits: {
        fileSize: 5 * 1024 * 1024 // 5MB limit
    }
});

const uploadGraduates = multer({
    storage: storageGraduates,
    fileFilter: fileFilter,
    limits: {
        fileSize: 5 * 1024 * 1024 // 5MB limit
    }
});

// Upload university logo endpoint
router.post('/logo', authenticate, isAdmin, uploadUniversities.single('file'), checkUploadedFiles, (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'No file uploaded' });
        }
        
        const fileUrl = `uploads/universities/${req.file.filename}`;
        res.json({ url: fileUrl });
    } catch (error) {
        logger.error('Upload error', { error: error?.message || String(error) });
        res.status(500).json({ error: 'Failed to upload file' });
    }
});

// Upload graduate photo endpoint
router.post('/graduate-photo', authenticate, isAdmin, uploadGraduates.single('file'), checkUploadedFiles, (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'No file uploaded' });
        }
        
        const fileUrl = `uploads/graduates/${req.file.filename}`;
        res.json({ url: fileUrl });
    } catch (error) {
        logger.error('Upload error', { error: error?.message || String(error) });
        res.status(500).json({ error: 'Failed to upload file' });
    }
});

module.exports = router;
