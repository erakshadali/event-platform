import multer from 'multer';
import mongoose from 'mongoose';
import { HttpError } from '../utils/helpers.js';

export const notFound = (_req, _res, next) => next(new HttpError(404, 'Route not found.'));

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ message: err.message, errors: err.details });
  }
  if (err instanceof multer.MulterError) {
    const message = err.code === 'LIMIT_FILE_SIZE' ? 'Image is too large (max 2 MB).' : 'Upload failed.';
    return res.status(400).json({ message });
  }
  if (err instanceof mongoose.Error.ValidationError) {
    return res.status(400).json({ message: 'Invalid data.', errors: Object.fromEntries(Object.entries(err.errors).map(([k, v]) => [k, v.message])) });
  }
  if (err instanceof mongoose.Error.CastError) {
    return res.status(400).json({ message: 'Invalid id.' });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Malformed JSON body.' });
  }
  console.error(err);
  return res.status(500).json({ message: 'Something went wrong on our side. Please try again.' });
}
