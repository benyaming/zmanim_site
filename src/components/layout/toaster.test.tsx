import { act, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import messages from '../../../messages/en.json';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { showToast } from '@/lib/toast';

import { Toaster } from './toaster';

const page = (dialogOpen: boolean) => (
  <NextIntlClientProvider locale="en" messages={messages}>
    <main>
      <button type="button">Behind the dialog</button>
      <Toaster />
    </main>
    <Dialog open={dialogOpen}>
      <DialogContent>
        <DialogTitle>Export</DialogTitle>
        <DialogDescription>Export</DialogDescription>
      </DialogContent>
    </Dialog>
  </NextIntlClientProvider>
);

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('Toaster', () => {
  it('keeps one live region mounted and only changes its text', () => {
    render(page(false));
    const region = screen.getByRole('status');
    expect(region).toBeEmptyDOMElement();
    act(() => showToast('export.sentToBot'));
    expect(screen.getByRole('status')).toBe(region);
    expect(region).toHaveTextContent(messages.export.sentToBot);
    act(() => vi.advanceTimersByTime(4000));
    expect(region).toBeEmptyDOMElement();
  });

  it('changes the region again when the same message is repeated', () => {
    render(page(false));
    act(() => showToast('export.sentToBot'));
    const first = screen.getByText(messages.export.sentToBot);
    act(() => showToast('export.sentToBot'));
    expect(screen.getByText(messages.export.sentToBot)).not.toBe(first);
  });

  it('stays exposed to assistive technology while a dialog hides the page', () => {
    const { rerender } = render(page(false));
    rerender(page(true));
    // Role queries skip whatever is hidden from assistive technology.
    expect(screen.queryByRole('button', { name: 'Behind the dialog' })).toBeNull();
    act(() => showToast('export.sentToBot'));
    expect(screen.getByRole('status')).toHaveTextContent(messages.export.sentToBot);
  });
});
