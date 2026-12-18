const multer = require('multer');

const MAX_COVER_BYTES = 2 * 1024 * 1024;

const uploadCover = multer({
  // Kept in memory first, so the file is checked before anything is stored in GridFS.
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_COVER_BYTES, files: 1 },
}).single('cover');

module.exports = { uploadCover, MAX_COVER_BYTES };
