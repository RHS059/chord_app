// These are user-visible milestones, not internal reasoning.
export const steps = [
  { id: 'layout', label: 'Review the thread layout' },
  { id: 'replies', label: 'Check reply and close states' },
  { id: 'summary', label: 'Record findings' },
];

export const sampleRun = Object.freeze({
  demo: true,
  steps: steps.map((step) => ({ ...step, status: 'complete' })),
});

export const demoDuration = 2400;
export function beginDemo(startedAt, outcome = 'success', resumeAt = 0, acknowledges = false) {
  return { demo: true, startedAt, steps, outcome, resumeAt, acknowledges };
}

export function taskSnapshot(task, now) {
  const elapsed = Math.max(0, now - (task.startedAt ?? now));
  const acknowledgeMs = task.acknowledges ? 700 : 0;
  const acknowledged = task.demo && task.startedAt != null && elapsed < acknowledgeMs;
  const n = acknowledged ? -1 : (task.resumeAt || 0) + Math.floor((elapsed - acknowledgeMs) / demoDuration);
  const simulated = task.demo && task.startedAt != null;
  const milestones = task.steps.map((step, i) => {
    if (!simulated) return { ...step, status: step.status || 'pending' };
    if (task.outcome === 'error' && n >= 2 && i >= 1) {
      return { ...step, status: i === 1 ? 'failed' : 'not-run', detail: i === 1 ? (task.errorText||'An input became unavailable. Retry this step to continue.') : undefined };
    }
    if (task.outcome === 'warning' && n >= 2 && i === 1) {
      return { ...step, status: 'warning', detail: task.warningText||'This step finished, but a human still needs to check the source.' };
    }
    return { ...step, status: i < n ? 'complete' : i === n ? 'active' : 'pending' };
  });
  const completed = milestones.filter(step => step.status === 'complete' || step.status === 'warning').length;
  const warning = milestones.find(step => step.status === 'warning');
  const failed = milestones.find(step => step.status === 'failed');
  const blocked = milestones.find(step => step.status === 'blocked');
  const active = milestones.find(step => step.status === 'active');
  const finished = milestones.length > 0 && completed === milestones.length;
  return {
    milestones, completed, active, blocked, warning, failed, finished, acknowledged,
    status: acknowledged ? 'Acknowledged' : failed ? 'Failed' : blocked ? 'Blocked' : finished ? warning ? 'Complete with warning' : 'Complete' : active ? warning ? 'Working with warning' : 'Working' : 'Waiting',
    ticking: simulated && !finished && !failed && !blocked,
  };
}
