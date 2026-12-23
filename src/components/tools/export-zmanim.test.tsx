import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import messages from '../../../messages/en.json';
import { DEFAULT_HIDDEN_FAST_END } from '@/lib/calendar';
import type { PdfProgress } from '@/lib/export';
import type { AppLocation } from '@/lib/location';
import { DEFAULT_HAVDALAH_OPINION } from '@/lib/zmanim';

const JERUSALEM: AppLocation = { lat: 31.7683, lng: 35.2137, timeZoneId: 'Asia/Jerusalem', inIsrael: true, label: 'Jerusalem' };

vi.mock('@/components/providers/app-state', () => ({
  useAppState: () => ({
    location: JERUSALEM,
    savedLocations: [],
    candleLightingOffset: 40,
    havdalahOpinion: DEFAULT_HAVDALAH_OPINION,
    hiddenZmanim: [],
    hiddenLearning: [],
    hiddenFastEnd: DEFAULT_HIDDEN_FAST_END,
    useElevation: false,
    lehumra: false,
    // One zman and no learning keep the table small.
    exportPreset: { rangeDays: 28, keys: ['sunrise'], learning: [], fastEnds: [] },
    setExportPreset: vi.fn(),
  }),
}));
// Delivery is what is under test; drawing the sheets is not.
vi.mock('./export-preview', () => ({ ExportPdfPreview: () => null }));
vi.mock('./export-render', () => ({ renderExportPages: async () => ({ pages: [], dispose: () => {} }) }));
vi.mock('@/lib/export/pdf', () => ({ pagesToPdf: vi.fn() }));
vi.mock('@/lib/export/download', () => ({ downloadBlob: vi.fn() }));

const { downloadBlob } = await import('@/lib/export/download');
const { pagesToPdf } = await import('@/lib/export/pdf');
const { ExportZmanimTool } = await import('./export-zmanim');

beforeEach(() => {
  vi.mocked(downloadBlob).mockReset();
  vi.mocked(pagesToPdf).mockReset();
});

const show = () =>
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <ExportZmanimTool />
    </NextIntlClientProvider>,
  );

// By text: a role query walks the whole zmanim picker for every lookup.
const buttonNamed = (name: string) => screen.getByText(name, { selector: 'button' });

describe('ExportZmanimTool delivery', () => {
  it.each(['PDF', 'Excel', 'CSV'])('keeps an error on screen when the %s did not reach the bot chat', async (format) => {
    const deliver = format === 'PDF' ? vi.mocked(pagesToPdf) : vi.mocked(downloadBlob);
    deliver.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    show();
    const button = buttonNamed(format);
    const run = async () => {
      fireEvent.click(button);
      expect(button).toBeDisabled();
      // Excel loads its writer on demand, hence the generous wait.
      await waitFor(() => expect(button).toBeEnabled(), { timeout: 15_000 });
    };
    await run();
    expect(screen.getByText(messages.export.notDelivered)).toBeVisible();
    await run();
    expect(deliver).toHaveBeenCalledTimes(2);
    expect(screen.queryByText(messages.export.notDelivered)).toBeNull();
  }, 40_000);

  it('counts pages on the PDF button, and clears the count when the export throws', async () => {
    let report: ((progress: PdfProgress) => void) | undefined;
    let fail: ((reason: Error) => void) | undefined;
    vi.mocked(pagesToPdf).mockImplementationOnce((_pages, _filename, onProgress) => {
      report = onProgress;
      return new Promise((_resolve, reject) => {
        fail = reject;
      });
    });
    show();
    const button = buttonNamed('PDF');
    fireEvent.click(button);
    await waitFor(() => expect(report).toBeDefined(), { timeout: 15_000 });
    act(() => report!({ page: 3, total: 24 }));
    expect(button).toHaveTextContent(/^3\/24$/);
    expect(button).toBeDisabled();
    await act(async () => fail!(new Error('canvas')));
    expect(button).toHaveTextContent(/^PDF$/);
    expect(button).toBeEnabled();
    expect(screen.getByText(messages.export.failed)).toBeVisible();
  }, 20_000);
});
