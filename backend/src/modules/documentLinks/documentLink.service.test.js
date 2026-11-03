const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
require('dotenv').config();

const { Document } = require('../documents/document.model');
const { User } = require('../users/user.model');
const { Department } = require('../departments/department.model');
const { resolveDocumentLink } = require('./documentLink.service');

// Integration test against the real configured database (local dev/test
// Mongo — see .env) rather than a mock, since resolveDocumentLink's whole
// job is a handful of branches over real query results and the existing
// codebase has no mocking layer to build on. Every fixture this file
// creates is tagged and removed in `after`, never touching real data.

let authorId;
let departmentId;
const createdIds = [];

test.before(async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  const anyUser = await User.findOne({ role: 'controller' }).select('_id');
  const anyDept = await Department.findOne({}).select('_id');
  assert.ok(anyUser, 'expected at least one controller user to exist for fixtures — run the seed script first');
  assert.ok(anyDept, 'expected at least one department to exist for fixtures — run the seed script first');
  authorId = anyUser._id;
  departmentId = anyDept._id;
});

test.after(async () => {
  if (createdIds.length) await Document.deleteMany({ _id: { $in: createdIds } });
  await mongoose.disconnect();
});

async function makeDoc(overrides) {
  const doc = await Document.create({
    docId: `TEST-LINK-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: 'documentLink.service.test.js fixture',
    department: overrides.destination === 'Document Register' ? undefined : departmentId,
    author: authorId,
    destination: 'Read Site',
    status: 'Draft',
    ...overrides,
  });
  createdIds.push(doc._id);
  return doc;
}

test('nonexistent id resolves to not_found', async () => {
  const bogusId = new mongoose.Types.ObjectId().toString();
  const result = await resolveDocumentLink(bogusId, {});
  assert.deepEqual(result, { status: 'not_found' });
});

test('malformed id resolves to not_found, not a thrown error', async () => {
  const result = await resolveDocumentLink('not-a-valid-id', {});
  assert.deepEqual(result, { status: 'not_found' });
});

test('Read Site + Published is public to anyone', async () => {
  const doc = await makeDoc({ destination: 'Read Site', status: 'Published', type: 'Policy' });
  const anon = await resolveDocumentLink(doc._id.toString(), {});
  assert.deepEqual(anon, { status: 'ok', destination: 'Read Site', target: 'public' });
});

test('Read Site + Draft requires MS Publishing auth, is not public', async () => {
  const doc = await makeDoc({ destination: 'Read Site', status: 'Draft', type: 'Policy' });
  const anon = await resolveDocumentLink(doc._id.toString(), {});
  assert.deepEqual(anon, { status: 'auth_required', system: 'ms-publishing' });

  const staff = await resolveDocumentLink(doc._id.toString(), { user: { id: authorId } });
  assert.deepEqual(staff, { status: 'ok', destination: 'Read Site', target: 'ms-publishing' });
});

test('Read Site + Draft is forbidden to a Drawing Register session, not auth_required', async () => {
  const doc = await makeDoc({ destination: 'Read Site', status: 'Draft', type: 'Policy' });
  const result = await resolveDocumentLink(doc._id.toString(), { drawingRegisterUser: { id: authorId } });
  assert.deepEqual(result, { status: 'forbidden' });
});

test('Document Register + Published is public to anyone', async () => {
  const doc = await makeDoc({ destination: 'Document Register', status: 'Published', type: 'Manual', department: undefined });
  const anon = await resolveDocumentLink(doc._id.toString(), {});
  assert.deepEqual(anon, { status: 'ok', destination: 'Document Register', target: 'public' });
});

test('Archived is treated as non-public, same as Draft', async () => {
  const doc = await makeDoc({ destination: 'Read Site', status: 'Archived', type: 'Policy' });
  const anon = await resolveDocumentLink(doc._id.toString(), {});
  assert.deepEqual(anon, { status: 'auth_required', system: 'ms-publishing' });

  const staff = await resolveDocumentLink(doc._id.toString(), { user: { id: authorId } });
  assert.deepEqual(staff, { status: 'ok', destination: 'Read Site', target: 'ms-publishing' });
});

test('Drawing Register + Published requires a Drawing Register session, defaults anonymous to that login', async () => {
  const doc = await makeDoc({ destination: 'Drawing Register', status: 'Published', department: departmentId });
  const anon = await resolveDocumentLink(doc._id.toString(), {});
  assert.deepEqual(anon, { status: 'auth_required', system: 'drawing-register' });
});

test('Drawing Register + Published is reachable by a Drawing Register session', async () => {
  const doc = await makeDoc({ destination: 'Drawing Register', status: 'Published', department: departmentId });
  const result = await resolveDocumentLink(doc._id.toString(), { drawingRegisterUser: { id: authorId } });
  assert.deepEqual(result, { status: 'ok', destination: 'Drawing Register', target: 'drawing-register' });
});

test('Drawing Register + Published is ALSO reachable by MS Publishing staff (internal workflow access)', async () => {
  const doc = await makeDoc({ destination: 'Drawing Register', status: 'Published', department: departmentId });
  const result = await resolveDocumentLink(doc._id.toString(), { user: { id: authorId } });
  assert.deepEqual(result, { status: 'ok', destination: 'Drawing Register', target: 'ms-publishing' });
});

test('Drawing Register + unpublished (in workflow) is not reachable by a Drawing Register session', async () => {
  const doc = await makeDoc({ destination: 'Drawing Register', status: 'Under Review', department: departmentId });
  const result = await resolveDocumentLink(doc._id.toString(), { drawingRegisterUser: { id: authorId } });
  // Not Published yet — a Drawing Register viewer never sees in-progress
  // drawings, so this falls through to MS Publishing staff access only.
  assert.deepEqual(result, { status: 'auth_required', system: 'drawing-register' });
});

test('an MS Publishing token cannot be mistaken for a Drawing Register session by the resolver itself', async () => {
  // Confirms the service-layer contract: it trusts whatever the caller
  // (documentLink.controller.js, via middlewares/optionalAuth.js) already
  // decided was a drawingRegisterUser — this test exists so a future change
  // to resolveDocumentLink can't silently start treating `user` as
  // sufficient for Drawing Register access.
  const doc = await makeDoc({ destination: 'Drawing Register', status: 'Published', department: departmentId });
  const result = await resolveDocumentLink(doc._id.toString(), { user: { id: authorId }, drawingRegisterUser: undefined });
  assert.equal(result.target, 'ms-publishing');
  assert.notEqual(result.target, 'drawing-register');
});
