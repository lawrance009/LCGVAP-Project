const express = require('express');
const router = express.Router();
const slideController = require('../controllers/slideController');
const authenticate = require('../middleware/authMiddleware');
const isAdmin = require('../middleware/adminMiddleware');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { checkUploadedFiles, EXTENSION_FOR_MIME } = require('../middleware/uploadMiddleware');

// Raster images only. SVG is excluded on purpose: it can carry scripts.
const SLIDE_MIMES = ['image/jpeg', 'image/png', 'image/webp'];

// Configure Multer for Slide Images
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        const uploadDir = 'uploads/slides/';
        // Ensure directory exists
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir, { recursive: true });
        }
        cb(null, uploadDir);
    },
    filename: function (req, file, cb) {
        // Extension from the checked MIME type, never from the uploader's filename.
        cb(null, `slide-${crypto.randomBytes(16).toString('hex')}${EXTENSION_FOR_MIME[file.mimetype]}`);
    }
});

const upload = multer({
    storage: storage,
    limits: { fileSize: 20 * 1024 * 1024 }, // 20MB limit
    fileFilter: (req, file, cb) => {
        if (SLIDE_MIMES.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error('Only JPG, PNG and WEBP images are allowed'));
        }
    }
});

// Routes
router.get('/', authenticate, isAdmin, slideController.getAllSlides); // Admin view (all)
router.get('/public', slideController.getPublicSlides); // Public view (active only)
router.post('/', authenticate, isAdmin, upload.single('image'), checkUploadedFiles, slideController.addSlide);
router.put('/:id', authenticate, isAdmin, slideController.updateSlide);
router.delete('/:id', authenticate, isAdmin, slideController.deleteSlide);

// Error handling middleware for Multer
router.use((err, req, res, next) => {
    if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
            return res.status(400).json({ message: 'File is too large. Max size is 20MB.' });
        }
    }
    next(err);
});

module.exports = router;
