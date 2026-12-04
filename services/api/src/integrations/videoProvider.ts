// Assessment 08 — EdTech integrations: video hosting.
// A clearly-identified mock provider (per project instructions: a partial or
// mocked integration must never be presented as a completed production one).
// Swap MODE=live and implement realProvider() against Mux/Vimeo/etc for prod.
const MODE = process.env.VIDEO_PROVIDER_MODE || 'mock';

export async function getPlaybackUrl(assetId: string): Promise<string> {
  if (MODE === 'mock') {
    return `https://mock-video.edusphere.test/playback/${assetId}`;
  }
  throw new Error('Live video provider not configured in this environment');
}
