const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
require('dotenv').config();

const { Document } = require('./document.model');
const { User } = require('../users/user.model');
const { Department } = require('../departments/department.model');
// Registers the Discipline model — getDocumentById() populates it, and
// nothing document.service.js itself requires registers it (only the real
// app boot, via disciplines' own routes, normally does).
require('../disciplines/discipline.model');
const documentService = require('./document.service');
const { BadRequestError, ConflictError } = require('../../common/errors');

// Regression coverage for the author "delete a Draft" feature: deleteDraft()/
// restoreDraft() must be fully segmented from the Controller's existing
// archive()/restore() for Published documents, even though both ultimately
// set status: 'Archived'. These tests pin down: ownership enforcement,
// status preconditions, and — the thing most likely to silently regress —
// that each pair's restore function refuses to touch the other's documents.

let authorId;
let otherAuthorId;
let departmentId;
const createdDocIds = [];

test.before(async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  const author = await User.findOne({ role: 'author' }).select('_id');
  const controller = await User.findOne({ role: 'controller' }).select('_id');
  const dept = await Department.findOne({}).select('_id');
  assert.ok(author, 'expected at least one author user to exist — run the seed script first');
  assert.ok(controller, 'expected at least one controller user to exist — run the seed script first');
  assert.ok(dept, 'expected at least one department to exist — run the seed script first');
  authorId = author._id.toString();
  otherAuthorId = controller._id.toString();
  departmentId = dept._id.toString();
});

test.after(async () => {
  if (createdDocIds.length) await Document.deleteMany({ _id: { $in: createdDocIds } });
  await mongoose.disconnect();
});

async function createDraft() {
  const doc = await documentService.createDocument({
    title: `Delete-draft test ${Date.now()}-${Math.random()}`,
    department: departmentId,
    type: 'Policy',
    destination: 'Read Site',
    authorId,
  });
  createdDocIds.push(doc._id);
  return doc;
}

async function createPublished() {
  const doc = await documentService.createDocument({
    title: `Delete-draft test (published) ${Date.now()}-${Math.random()}`,
    department: departmentId,
    type: 'Policy',
    destination: 'Read Site',
    authorId,
    status: 'Published',
  });
  createdDocIds.push(doc._id);
  return doc;
}

test('deleteDraft() moves a Draft to Archived, tagged as archived from Draft', async () => {
  const draft = await createDraft();
  const archived = await documentService.deleteDraft(draft._id.toString(), authorId);
  assert.equal(archived.status, 'Archived');
  assert.equal(archived.archivedFromStatus, 'Draft');
  assert.equal(archived.archivedBy.toString(), authorId);
});

test('deleteDraft() refuses a non-author', async () => {
  const draft = await createDraft();
  await assert.rejects(() => documentService.deleteDraft(draft._id.toString(), otherAuthorId), BadRequestError);
});

test('deleteDraft() refuses a document that is not a Draft', async () => {
  const published = await createPublished();
  await assert.rejects(() => documentService.deleteDraft(published._id.toString(), authorId), ConflictError);
});

test('restoreDraft() sends a deleted draft back to Draft, clearing the archive fields', async () => {
  const draft = await createDraft();
  await documentService.deleteDraft(draft._id.toString(), authorId);
  const restored = await documentService.restoreDraft(draft._id.toString(), authorId);
  assert.equal(restored.status, 'Draft');
  assert.equal(restored.archivedFromStatus, null);
  assert.equal(restored.archivedBy, null);
});

test('restoreDraft() refuses a non-author', async () => {
  const draft = await createDraft();
  await documentService.deleteDraft(draft._id.toString(), authorId);
  await assert.rejects(() => documentService.restoreDraft(draft._id.toString(), otherAuthorId), BadRequestError);
});

test('restoreDraft() refuses a document that was archived from Published, not Draft — segmentation from the Controller flow', async () => {
  const published = await createPublished();
  await documentService.archive(published._id.toString(), otherAuthorId, '');
  await assert.rejects(() => documentService.restoreDraft(published._id.toString(), authorId), BadRequestError);
});

test("restore() (the Controller's Published-recall flow) refuses a document deleted from Draft — segmentation the other way", async () => {
  const draft = await createDraft();
  await documentService.deleteDraft(draft._id.toString(), authorId);
  await assert.rejects(() => documentService.restore(draft._id.toString(), otherAuthorId), BadRequestError);
});
