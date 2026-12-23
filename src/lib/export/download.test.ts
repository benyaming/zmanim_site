import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const env = vi.hoisted(() => ({ telegram: true, initData: 'signed' as string | null }));
vi.mock('@/lib/telegram/mini-app', () => ({
  isTelegramMiniApp: () => env.telegram,
  telegramInitData: () => env.initData,
}));
vi.mock('@/lib/telegram/bot-sync', () => ({ sendExportToBot: vi.fn() }));
vi.mock('@/lib/toast', () => ({ showToast: vi.fn() }));

const { sendExportToBot } = await import('@/lib/telegram/bot-sync');
const { showToast } = await import('@/lib/toast');
const { downloadBlob } = await import('./download');

const blob = new Blob(['x']);
const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

beforeEach(() => {
  // jsdom has no object URLs.
  URL.createObjectURL = vi.fn(() => 'blob:x');
  URL.revokeObjectURL = vi.fn();
});

afterEach(() => {
  vi.clearAllMocks();
  env.telegram = true;
  env.initData = 'signed';
});

describe('downloadBlob', () => {
  it('relays through the bot inside Telegram, without a browser download', async () => {
    vi.mocked(sendExportToBot).mockResolvedValue(true);
    await expect(downloadBlob(blob, 'a.pdf')).resolves.toBe(true);
    expect(sendExportToBot).toHaveBeenCalledWith('signed', blob, 'a.pdf');
    expect(showToast).toHaveBeenCalledWith('export.sentToBot');
    expect(click).not.toHaveBeenCalled();
  });

  it('reports a failed relay to the caller, and still tries a browser download', async () => {
    vi.mocked(sendExportToBot).mockResolvedValue(false);
    await expect(downloadBlob(blob, 'a.pdf')).resolves.toBe(false);
    expect(showToast).toHaveBeenCalledWith('export.sendToBotFailed');
    expect(click).toHaveBeenCalledTimes(1);
  });

  it('counts a launch without initData as a failed relay', async () => {
    env.initData = null;
    await expect(downloadBlob(blob, 'a.pdf')).resolves.toBe(false);
    expect(sendExportToBot).not.toHaveBeenCalled();
    expect(click).toHaveBeenCalledTimes(1);
  });

  it('is a plain, successful download outside Telegram', async () => {
    env.telegram = false;
    await expect(downloadBlob(blob, 'a.pdf')).resolves.toBe(true);
    expect(sendExportToBot).not.toHaveBeenCalled();
    expect(showToast).not.toHaveBeenCalled();
    expect(click).toHaveBeenCalledTimes(1);
  });
});
