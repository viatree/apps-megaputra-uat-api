const path = require('path');
const fs = require('fs');

const UPLOAD_DIR = process.env.UPLOAD_DIR || 'uploads';

const UPLOAD_ROOT = path.resolve(process.cwd(), UPLOAD_DIR);

fs.mkdirSync(UPLOAD_ROOT, { recursive: true });

module.exports = { UPLOAD_DIR, UPLOAD_ROOT };
