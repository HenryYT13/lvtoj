import assert from 'node:assert/strict';
import { test } from 'node:test';
import { generateDraftTests, hasCompleteVerifiedTests, canPublishDraft } from '../src/utils/testgenQueue.js';

const suite = n => Array.from({ length: n }, (_, i) => ({
  input_data: String(i + 1), expected_output: String(i + 1), integrity_status: 'VERIFIED',
}));

test('requires exactly the requested number of unique verified tests', () => {
  assert.equal(hasCompleteVerifiedTests(suite(40), 40), true);
  assert.equal(hasCompleteVerifiedTests(suite(25), 40), false);
  assert.equal(hasCompleteVerifiedTests([], 40), false);
  assert.equal(hasCompleteVerifiedTests([...suite(39), suite(1)[0]], 40), false);
  const invalid = suite(40);
  invalid[0].integrity_status = 'UNVERIFIED';
  assert.equal(hasCompleteVerifiedTests(invalid, 40), false);
});

test('polls persistent job, resumes missing tests, fetches real final test data', async () => {
  const calls = [];
  let resume = false;
  const api = async (path, opts = {}) => {
    calls.push([path, opts]);
    if (path.endsWith('/jobs')) return { job_id: 7, status: 'pending', verified_count: 0 };
    if (path.endsWith('/resume')) {
      resume = true;
      return { job_id: 7, status: 'running', verified_count: 25 };
    }
    if (path.endsWith('include_tests=false')) return resume ?
      { job_id: 7, status: 'completed', verified_count: 40 } :
      { job_id: 7, status: 'incomplete', verified_count: 25, can_resume: true };
    return { job_id: 7, status: 'completed', verified_count: 40, tests: suite(40) };
  };
  const result = await generateDraftTests(api, { statement_md: 'example' }, { wait: async () => {} });
  assert.equal(result.status, 'completed');
  assert.equal(hasCompleteVerifiedTests(result.tests, 40), true);
  assert.equal(calls[0][1].body.synchronous, false);
  assert.equal(calls.filter(([path]) => path.endsWith('/resume')).length, 1);
  assert.ok(!calls.some(([path]) => path === '/problems/generate-tests'));
});

test('stops bounded replenishment and returns partial results honestly', async () => {
  let resumes = 0;
  const api = async (path) => {
    if (path.endsWith('/resume')) resumes++;
    if (path.endsWith('include_tests=true')) return { job_id: 8, status: 'incomplete', verified_count: 25, tests: suite(25) };
    return { job_id: 8, status: 'incomplete', verified_count: 25, can_resume: true };
  };
  const result = await generateDraftTests(api, { statement_md: 'example' }, { maxResumes: 2 });
  assert.equal(resumes, 2);
  assert.equal(result.status, 'incomplete');
  assert.equal(hasCompleteVerifiedTests(result.tests, 40), false);
});

test('explicit request-scoped API key uses only legacy endpoint', async () => {
  const calls = [];
  await generateDraftTests(async (path, opts) => {
    calls.push([path, opts.body]);
    return { status: 'completed', tests: suite(40) };
  }, { statement_md: 'example', api_key: 'test-placeholder' });
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], '/problems/generate-tests');
  assert.equal(calls[0][1].count, 40);
});

test('temporary poll error retries without creating a new job', async () => {
  let polls = 0;
  let creates = 0;
  const api = async path => {
    if (path.endsWith('/jobs')) { creates++; return { job_id: 9, status: 'pending' }; }
    if (path.endsWith('include_tests=false') && polls++ === 0) throw new Error('temporary');
    if (path.endsWith('include_tests=false')) return { job_id: 9, status: 'completed' };
    return { job_id: 9, status: 'completed', tests: suite(40) };
  };
  const result = await generateDraftTests(api, { statement_md: 'example' }, { wait: async () => {} });
  assert.equal(creates, 1);
  assert.equal(result.tests.length, 40);
});

test('stale statement or incomplete job blocks publishing even if 40 tests exist', () => {
  assert.equal(canPublishDraft({ tests: suite(40), testgen_status: 'stale' }), false);
  assert.equal(canPublishDraft({ tests: suite(40), testgen_status: 'incomplete' }), false);
  assert.equal(canPublishDraft({ tests: suite(40), testgen_status: 'completed' }), true);
  assert.equal(canPublishDraft({ tests: suite(25), testgen_status: 'completed' }), false);
});
