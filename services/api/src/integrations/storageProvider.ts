// Mock object storage for course assets/submission files. Timeouts and a
// single retry on transient failure — never retries a non-idempotent write
// blindly (per the reliability non-functional requirement).
const MODE = process.env.STORAGE_PROVIDER_MODE || 'mock';

export async function uploadFile(key: string, _content: Buffer, attempt = 1): Promise<string> {
  if (MODE !== 'mock') throw new Error('Live storage provider not configured in this environment');
  try {
    await new Promise((resolve, reject) => {
      const t = setTimeout(resolve, 10);
      if (attempt > 2) { clearTimeout(t); reject(new Error('simulated transient failure')); }
    });
    return `https://mock-storage.edusphere.test/${key}`;
  } catch (err) {
    if (attempt < 2) return uploadFile(key, _content, attempt + 1); // one bounded retry
    throw err;
  }
}
