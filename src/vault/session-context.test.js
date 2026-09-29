import React from 'react';
import { AppState, TextInput, View } from 'react-native';
import { act, create } from 'react-test-renderer';

const mockRestore = jest.fn();
const mockPreview = jest.fn();
jest.mock('./session-runtime', () => ({ sessionDependencies: {} }));
jest.mock('./native-autofill', () => ({ nativeAutofill: { clearEntries: jest.fn() } }));
jest.mock('./session', () => ({
  VaultSession: jest.fn(() => ({
    snapshot: () => ({ status: 'locked' }),
    start: async () => undefined,
    lock: jest.fn(),
    idleLockMinutes: () => 5,
    restoreBackup: mockRestore,
    previewBackup: mockPreview,
  })),
}));

import { SessionProvider, useVaultSession } from './session-context';
import { VaultSession } from './session';
import { ActivityTextInput } from '../ui/activity-text-input';

it('resets idle expiry on keyboard focus and still locks after five inactive minutes', async () => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date('2026-09-29T00:00:00Z'));
  let locked = false;
  const session = {
    snapshot: () => ({ status: locked ? 'locked' : 'unlocked' }),
    start: async () => undefined,
    lock: jest.fn(() => { locked = true; }),
    idleLockMinutes: () => 5,
  };
  VaultSession.mockImplementationOnce(() => session);
  const subscription = jest.spyOn(AppState, 'addEventListener').mockImplementation(() => ({ remove: jest.fn() }));
  let root;
  try {
    await act(async () => { root = create(<SessionProvider><View /></SessionProvider>); });
    act(() => { jest.advanceTimersByTime(299_000); });
    const activityView = root.root.findAllByType(View).find((node) => node.props.onTouchStart);
    act(() => { activityView.props.onFocus(); });
    act(() => { jest.advanceTimersByTime(1_000); });
    expect(session.lock).not.toHaveBeenCalled();
    act(() => { jest.advanceTimersByTime(299_000); });
    expect(session.lock).toHaveBeenCalledTimes(1);
    expect(locked).toBe(true);
  } finally {
    if (root) await act(async () => { root.unmount(); });
    subscription.mockRestore();
    jest.useRealTimers();
  }
});

it('resets idle expiry while typing in the same field and still locks after inactivity', async () => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date('2026-09-29T00:00:00Z'));
  let locked = false;
  const session = {
    snapshot: () => ({ status: locked ? 'locked' : 'unlocked' }),
    start: async () => undefined,
    lock: jest.fn(() => { locked = true; }),
    idleLockMinutes: () => 5,
  };
  VaultSession.mockImplementationOnce(() => session);
  const subscription = jest.spyOn(AppState, 'addEventListener').mockImplementation(() => ({ remove: jest.fn() }));
  const onChangeText = jest.fn();
  let root;
  try {
    await act(async () => { root = create(<SessionProvider><ActivityTextInput accessibilityLabel="Search records" onChangeText={onChangeText} /></SessionProvider>); });
    for (let i = 0; i < 8; i += 1) {
      act(() => { jest.advanceTimersByTime(40_000); });
      const input = root.root.findByType(TextInput);
      act(() => { input.props.onChangeText('q'.repeat(i + 1)); });
      expect(session.lock).not.toHaveBeenCalled();
    }
    expect(onChangeText).toHaveBeenLastCalledWith('q'.repeat(8));
    act(() => { jest.advanceTimersByTime(299_000); });
    expect(session.lock).not.toHaveBeenCalled();
    act(() => { jest.advanceTimersByTime(1_000); });
    expect(session.lock).toHaveBeenCalledTimes(1);
    expect(locked).toBe(true);
  } finally {
    if (root) await act(async () => { root.unmount(); });
    subscription.mockRestore();
    jest.useRealTimers();
  }
});

it('retains a selected encrypted backup through concealment and a failed restore', async () => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  let listener;
  let latest;
  let setters;
  const subscription = jest.spyOn(AppState, 'addEventListener').mockImplementation((_, callback) => {
    listener = callback;
    return { remove: jest.fn() };
  });
  function Probe() {
    latest = useVaultSession();
    setters = { candidate: latest.setPendingRestore, message: latest.setBackupMessage };
    return null;
  }
  let root;
  try {
    await act(async () => { root = create(<SessionProvider><Probe /></SessionProvider>); });
    const candidate = new Uint8Array([1, 2, 3]);
    await act(async () => { listener('background'); });
    await act(async () => {
      setters.candidate(candidate);
      setters.message('Unable to read backup');
    });
    await act(async () => { listener('active'); });
    expect(latest.pendingRestore).toBe(candidate);
    expect(latest.backupMessage).toBe('Unable to read backup');

    mockPreview.mockRejectedValueOnce(new Error('wrong password'));
    await act(async () => { expect(await latest.previewBackup('wrong password', candidate)).toBeUndefined(); });
    expect(latest.pendingRestore).toBe(candidate);
    const preview = { recordCount: 1, updatedUtc: '2026-09-28T00:00:00Z' };
    mockPreview.mockResolvedValueOnce(preview);
    await act(async () => { expect(await latest.previewBackup('correct password', candidate)).toEqual(preview); });

    mockRestore.mockRejectedValueOnce(new Error('Unable to restore backup'));
    await act(async () => { await latest.restoreBackup('wrong password', candidate); });
    expect(latest.pendingRestore).toBe(candidate);
    mockRestore.mockResolvedValueOnce(undefined);
    await act(async () => { await latest.restoreBackup('correct password', candidate); });
    expect(latest.pendingRestore).toBeNull();
  } finally {
    if (root) await act(async () => { root.unmount(); });
    subscription.mockRestore();
  }
});
