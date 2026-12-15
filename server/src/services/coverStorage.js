const { Readable } = require('node:stream');
const { pipeline } = require('node:stream/promises');
const mongoose = require('mongoose');

const BUCKET_NAME = 'covers';

function bucket() {
  return new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: BUCKET_NAME });
}

async function saveCover({ buffer, filename, contentType }) {
  const upload = bucket().openUploadStream(filename, { metadata: { contentType } });
  await pipeline(Readable.from([buffer]), upload);
  return upload.id;
}

function findCover(fileId) {
  return bucket().find({ _id: fileId }).next();
}

function openCoverStream(fileId) {
  return bucket().openDownloadStream(fileId);
}

async function deleteCover(fileId) {
  await bucket().delete(fileId);
}

async function deleteAllCovers() {
  const { db } = mongoose.connection;
  await Promise.all([
    db.collection(`${BUCKET_NAME}.files`).deleteMany({}),
    db.collection(`${BUCKET_NAME}.chunks`).deleteMany({}),
  ]);
}

module.exports = { saveCover, findCover, openCoverStream, deleteCover, deleteAllCovers, BUCKET_NAME };
