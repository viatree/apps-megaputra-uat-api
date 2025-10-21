const path = require('path');
const fs = require('fs');
const multer = require('multer');
const crypto = require('crypto');
const { moduleDir, ensureDir, toRel, toApiUrl } = require('./nas');

function makeStorage(modName) {
  return multer.diskStorage({
    destination: (_req, _file, cb) => {
      const dir = moduleDir(modName); ensureDir(dir); cb(null, dir);
    },
    filename: (_req, file, cb) => {
      const ext = (path.extname(file.originalname||'').toLowerCase()).slice(0,10);
      const id = crypto.randomBytes(10).toString('hex');
      cb(null, `${Date.now()}_${id}${ext}`);
    }
  });
}

function makeUploader(modName, limitMB=25) {
  return multer({
    storage: makeStorage(modName),
    limits: { fileSize: Number(limitMB)*1024*1024, files: 10 }
  });
}

module.exports = { makeUploader, toRel, toApiUrl };
