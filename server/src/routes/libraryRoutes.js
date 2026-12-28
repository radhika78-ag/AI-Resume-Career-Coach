import { Router } from 'express';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import multer from 'multer';
import {
  listLibrary,
  getActiveResume,
  previewLibraryItem,
  uploadToLibrary,
  uploadNewVersion,
  renameLibraryItem,
  activateLibraryItem,
  deleteLibraryItem,
} from '../controllers/libraryController.js';
import { requireAuth } from '../middleware/auth.js';
import { AppError } from '../utils/httpError.js';
import { MAX_RESUME_FILE_SIZE_BYTES } from '../services/resumeParserService.js';

const router = Router();

const TEMP_UPLOAD_DIR = path.join(os.tmpdir(), 'arcc-resume-uploads');
fs.mkdirSync(TEMP_UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdirSync(TEMP_UPLOAD_DIR, { recursive: true });
    cb(null, TEMP_UPLOAD_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const safeExt = ext === '.pdf' || ext === '.docx' ? ext : '.tmp';
    cb(null, `${Date.now()}-${crypto.randomBytes(12).toString('hex')}${safeExt}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: MAX_RESUME_FILE_SIZE_BYTES, files: 1 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (ext !== '.pdf' && ext !== '.docx') {
      return cb(
        new AppError(
          400,
          'Unsupported file type. Please upload a PDF (.pdf) or Word (.docx) document.'
        )
      );
    }
    return cb(null, true);
  },
});

function handleSingleUpload(req, res, next) {
  upload.single('resume')(req, res, (err) => {
    if (!err) return next();
    if (err instanceof AppError) return next(err);
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(new AppError(413, 'File is too large. Maximum allowed resume size is 5 MB.'));
      }
      return next(new AppError(400, `Upload error: ${err.message}`));
    }
    return next(err);
  });
}

router.use(requireAuth);

router.get('/', listLibrary);
router.get('/active', getActiveResume);
router.post('/upload', handleSingleUpload, uploadToLibrary);
router.get('/:id/preview', previewLibraryItem);
router.post('/:id/version', handleSingleUpload, uploadNewVersion);
router.patch('/:id', renameLibraryItem);
router.post('/:id/activate', activateLibraryItem);
router.delete('/:id', deleteLibraryItem);

export default router;
