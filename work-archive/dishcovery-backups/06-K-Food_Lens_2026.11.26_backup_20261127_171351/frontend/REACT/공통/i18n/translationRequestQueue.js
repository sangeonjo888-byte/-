let translationQueue = Promise.resolve();

const wait = milliseconds => new Promise(resolve => window.setTimeout(resolve, milliseconds));

export function requestTranslation(run) {
  const job = translationQueue.then(async () => {
    for (let attempt = 0; ; attempt += 1) {
      try {
        return await run();
      } catch (error) {
        const transient = error?.status === 429 || error?.status === 503;
        if (!transient || attempt >= 1) throw error;
        const delay = error.retryAfterMs ?? (error.status === 429 ? 60000 : 8000);
        await wait(Math.min(Math.max(delay, 1000), 60000));
      }
    }
  });

  translationQueue = job.catch(() => {});
  return job;
}
