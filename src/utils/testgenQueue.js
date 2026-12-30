// Keep bulk PDF/DOCX generation serial and use the persistent job API.
// Custom keys are deliberately not persisted in queued jobs; retain the legacy
// request only for an explicitly supplied key, still one request at a time.
const jobsPath = '/admin/test-integrity/testgen/jobs';
const active = new Set(['pending', 'running', 'retry_wait']);
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

export function hasCompleteVerifiedTests(tests, requested = 40) {
  if (!Number.isInteger(requested) || requested < 1 || !Array.isArray(tests) || tests.length !== requested) return false;
  const inputs = new Set();
  for (const t of tests) {
    const input = String(t?.input_data ?? '').replace(/\r\n/g, '\n').trim();
    if (!input || t?.integrity_status !== 'VERIFIED' || t.expected_output == null || inputs.has(input)) return false;
    inputs.add(input);
  }
  return true;
}

export function canPublishDraft(problem) {
  return problem?.testgen_status === 'completed' &&
    hasCompleteVerifiedTests(problem.tests, problem.testgen_requested_count || 40);
}

export async function generateDraftTests(api, payload, {
  requested = 40,
  onProgress = () => {},
  wait = sleep,
  now = Date.now,
  maxWaitMs = 20 * 60 * 1000,
  maxResumes = 2,
} = {}) {
  if (payload.api_key) {
    // The legacy endpoint supports request-scoped keys; never store them in a draft.
    const result = await api('/problems/generate-tests', {
      method: 'POST', body: { ...payload, count: requested },
    });
    onProgress(result);
    return result;
  }
  let job = await api(jobsPath, {
    method: 'POST', body: { ...payload, count: requested, synchronous: false },
  });
  if (!job?.job_id) throw new Error('Test generation job was not created.');
  const id = job.job_id;
  const start = now();
  let resumes = 0;
  let errors = 0;
  const getJob = include => api(`${jobsPath}/${id}?include_tests=${include}`);
  onProgress(job);
  while (now() - start < maxWaitMs) {
    if (active.has(job.status)) {
      await wait(2500);
      try {
        job = await getJob(false);
        errors = 0;
        onProgress(job);
      } catch (error) {
        if (error?.status === 401 || error?.status === 403 || error?.status === 404 || ++errors >= 6) throw error;
        await wait(Math.min(errors * 2000, 10000));
      }
      continue;
    }
    if ((job.status === 'incomplete' || job.status === 'failed') && job.can_resume && resumes < maxResumes) {
      resumes += 1;
      job = await api(`${jobsPath}/${id}/resume`, { method: 'POST' });
      onProgress(job);
      continue;
    }
    return await getJob(true);
  }
  // Preserve job identity and available staged results; don't label the timeout successful.
  return await getJob(true);
}
