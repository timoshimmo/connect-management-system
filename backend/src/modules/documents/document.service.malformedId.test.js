const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
require('dotenv').config();

const documentService = require('./document.service');
const readSiteService = require('../readSite/readSite.service');
const { NotFoundError } = require('../../common/errors');

// Regression test for a bug this review surfaced: a syntactically malformed
// id (as opposed to a well-formed but nonexistent one) made Mongoose throw
// a raw CastError before these functions' own `if (!doc)` checks ever ran,
// surfacing as an unhandled 500 on every route built on them — including
// public, unauthenticated ones (GET /read-site/documents/:id/file,
// GET /document-register/:id). Confirms the fix: a malformed id now
// produces the same NotFoundError a genuinely-missing document would.

test.before(async () => {
  await mongoose.connect(process.env.MONGODB_URI);
});

test.after(async () => {
  await mongoose.disconnect();
});

const MALFORMED_IDS = ['not-a-valid-id', '123', '', 'a'.repeat(24).slice(0, 23) + '!'];

for (const id of MALFORMED_IDS) {
  test(`document.service.getDocumentById("${id}") throws NotFoundError, not a raw CastError`, async () => {
    await assert.rejects(() => documentService.getDocumentById(id), NotFoundError);
  });

  test(`readSite.service.getPublishedDocument("${id}") throws NotFoundError, not a raw CastError`, async () => {
    await assert.rejects(() => readSiteService.getPublishedDocument(id, 'Read Site'), NotFoundError);
  });

  test(`readSite.service.getPublicDocumentFile("${id}") throws NotFoundError, not a raw CastError`, async () => {
    await assert.rejects(() => readSiteService.getPublicDocumentFile(id, 'Read Site'), NotFoundError);
  });
}

test('a well-formed but nonexistent id still throws NotFoundError (no regression from the fix)', async () => {
  const bogusId = new mongoose.Types.ObjectId().toString();
  await assert.rejects(() => documentService.getDocumentById(bogusId), NotFoundError);
  await assert.rejects(() => readSiteService.getPublishedDocument(bogusId, 'Read Site'), NotFoundError);
  await assert.rejects(() => readSiteService.getPublicDocumentFile(bogusId, 'Read Site'), NotFoundError);
});
