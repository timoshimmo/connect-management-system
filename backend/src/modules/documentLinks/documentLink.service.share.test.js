const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
require('dotenv').config();

const { Document } = require('../documents/document.model');
const { User } = require('../users/user.model');
const { DrawingRegisterUser } = require('../drawingRegisterUsers/drawingRegisterUser.model');
const { Department } = require('../departments/department.model');
const { AuditLog } = require('../auditLogs/auditLog.model');
const { recordDocumentLinkShare } = require('./documentLink.service');

// Regression coverage for the gap the production-hardening review found:
// AuditLog.user only ever referenced the MS Publishing User model, so a
// Drawing Register session sharing a link produced no audit record at all.
// recordDocumentLinkShare is the fix — these tests exist to pin down exactly
// who gets attributed, that nothing is ever attributed to an id the caller
// merely claims, and that the pre-existing MSP-only behavior is unchanged.

let mspUserId;
let drUserId;
let departmentId;
const createdDocIds = [];

test.before(async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  const anyUser = await User.findOne({ role: 'controller' }).select('_id');
  const anyDrUser = await DrawingRegisterUser.findOne({}).select('_id');
  const anyDept = await Department.findOne({}).select('_id');
  assert.ok(anyUser, 'expected at least one controller user to exist — run the seed script first');
  assert.ok(anyDrUser, 'expected at least one Drawing Register user to exist — run the seed script first');
  assert.ok(anyDept, 'expected at least one department to exist — run the seed script first');
  mspUserId = anyUser._id;
  drUserId = anyDrUser._id;
  departmentId = anyDept._id;
});

test.after(async () => {
  if (createdDocIds.length) {
    await Document.deleteMany({ _id: { $in: createdDocIds } });
    await AuditLog.deleteMany({ targetId: { $in: createdDocIds }, action: 'share' });
  }
  await mongoose.disconnect();
});

async function makeDoc() {
  const doc = await Document.create({
    docId: `TEST-SHARE-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: 'documentLink.service.share.test.js fixture',
    department: departmentId,
    author: mspUserId,
    destination: 'Drawing Register',
    status: 'Published',
  });
  createdDocIds.push(doc._id);
  return doc;
}

test('an MS Publishing caller is logged under `user`, with `drawingRegisterUser` left null', async () => {
  const doc = await makeDoc();
  const result = await recordDocumentLinkShare(doc._id.toString(), { user: { id: mspUserId }, drawingRegisterUser: null });
  assert.deepEqual(result, { logged: true });

  const entry = await AuditLog.findOne({ targetId: doc._id, action: 'share' });
  assert.ok(entry);
  assert.equal(entry.user.toString(), mspUserId.toString());
  assert.equal(entry.drawingRegisterUser, null);
});

test('a Drawing Register caller is logged under `drawingRegisterUser`, with `user` left null', async () => {
  const doc = await makeDoc();
  const result = await recordDocumentLinkShare(doc._id.toString(), { user: null, drawingRegisterUser: { id: drUserId } });
  assert.deepEqual(result, { logged: true });

  const entry = await AuditLog.findOne({ targetId: doc._id, action: 'share' });
  assert.ok(entry);
  assert.equal(entry.drawingRegisterUser.toString(), drUserId.toString());
  assert.equal(entry.user, null);
});

test('an anonymous caller (neither session) is never logged', async () => {
  const doc = await makeDoc();
  const result = await recordDocumentLinkShare(doc._id.toString(), { user: null, drawingRegisterUser: null });
  assert.deepEqual(result, { logged: false });

  const entry = await AuditLog.findOne({ targetId: doc._id, action: 'share' });
  assert.equal(entry, null);
});

test('both sessions present attributes to the MS Publishing user (same precedence as resolveDocumentLink)', async () => {
  const doc = await makeDoc();
  await recordDocumentLinkShare(doc._id.toString(), { user: { id: mspUserId }, drawingRegisterUser: { id: drUserId } });

  const entry = await AuditLog.findOne({ targetId: doc._id, action: 'share' });
  assert.ok(entry);
  assert.equal(entry.user.toString(), mspUserId.toString());
  assert.equal(entry.drawingRegisterUser, null);
});

test('a malformed document id is never logged, and never throws', async () => {
  const result = await recordDocumentLinkShare('not-a-valid-id', { user: { id: mspUserId }, drawingRegisterUser: null });
  assert.deepEqual(result, { logged: false });
});

test('a well-formed but nonexistent document id is never logged', async () => {
  const bogusId = new mongoose.Types.ObjectId().toString();
  const result = await recordDocumentLinkShare(bogusId, { user: { id: mspUserId }, drawingRegisterUser: null });
  assert.deepEqual(result, { logged: false });
});

test('a caller cannot be attributed by an id it merely claims — the function only ever trusts the identity object it is given, never anything else', async () => {
  // This is a contract test, not an integration test against the HTTP
  // layer: it documents that recordDocumentLinkShare has no parameter for a
  // client-supplied user id at all — the real impersonation defense is that
  // documentLink.controller.js only ever passes req.user/req.drawingRegisterUser
  // (populated exclusively by optionalAuth from a verified JWT), never
  // anything read from the request body or query string.
  const doc = await makeDoc();
  await recordDocumentLinkShare(doc._id.toString(), { user: { id: mspUserId }, drawingRegisterUser: null });
  const entry = await AuditLog.findOne({ targetId: doc._id, action: 'share' });
  assert.equal(entry.user.toString(), mspUserId.toString());
  assert.notEqual(entry.user.toString(), drUserId.toString());
});

test('backward compatibility: a pre-existing-shape audit record (no drawingRegisterUser field at all) still reads back fine', async () => {
  const doc = await makeDoc();
  const legacyEntry = await AuditLog.create({ user: mspUserId, action: 'share', targetType: 'document', targetId: doc._id });
  const reloaded = await AuditLog.findById(legacyEntry._id);
  assert.equal(reloaded.user.toString(), mspUserId.toString());
  assert.equal(reloaded.drawingRegisterUser, null);
});
