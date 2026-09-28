import React from 'react';
import { Text } from 'react-native';
import { act, create } from 'react-test-renderer';
import { SecurityDashboard } from './security-dashboard';

const now = '2026-09-28T00:00:00.000Z';
const entry = { id: 'a', title: 'Alpha', username: '', password: 'qwerty123', url: '', notes: '', favorite: false, createdUtc: now, updatedUtc: now };
const phrase = 'cedar lantern orbit meadow canyon';
const initial = { status: 'unlocked', dirty: false, payload: { schemaVersion: 1, vaultId: 'vault', createdUtc: now, updatedUtc: now, settings: { idleLockMinutes: 5 }, entries: [entry, { ...entry, id: 'b', title: 'Beta' }, { ...entry, id: 'c', title: 'Gamma', password: phrase }, { ...entry, id: 'd', title: 'Delta', password: phrase }, { ...entry, id: 'note', title: 'PrivateNoteSentinel', kind: 'note', password: '', notes: 'PrivateBodySentinel' }] } };
const texts = (root) => root.root.findAllByType(Text).map((node) => node.props.children).flat(Infinity).join(' ');

describe('security dashboard', () => {
  it('shows exact counts, routes edits, refreshes warnings and removes data on lock', async () => {
    let root;
    const onEdit = jest.fn();
    await act(async () => { root = create(<SecurityDashboard snapshot={initial} busy={false} onEdit={onEdit} />); });
    expect(texts(root)).toContain('Weak estimates:  2');
    expect(texts(root)).toContain('Reused passwords:  4  logins in  2  groups');
    for (const secret of ['qwerty123', phrase, 'PrivateNoteSentinel', 'PrivateBodySentinel']) expect(texts(root)).not.toContain(secret);
    await act(async () => { root.root.findAllByProps({ accessibilityLabel: 'Edit Alpha' })[0].props.onPress(); });
    expect(onEdit).toHaveBeenCalledWith('a');
    const edited = { ...initial, payload: { ...initial.payload, entries: initial.payload.entries.map((value) => value.id === 'b' ? { ...value, password: 'violet comet orchard pencil harbor' } : value) } };
    await act(async () => { root.update(<SecurityDashboard snapshot={edited} busy={false} onEdit={onEdit} />); });
    expect(texts(root)).toContain('Weak estimates:  1');
    expect(texts(root)).toContain('Reused passwords:  2  logins in  1  groups');
    expect(root.root.findAllByProps({ accessibilityLabel: 'Edit Beta' })).toHaveLength(0);
    await act(async () => { root.update(<SecurityDashboard snapshot={{ status: 'locked' }} busy={false} onEdit={onEdit} />); });
    expect(texts(root)).toContain('Unlock your vault');
    expect(texts(root)).not.toContain('Alpha');
    expect(texts(root)).not.toContain('Weak estimates');
    await act(async () => { root.unmount(); });
  });

  it('handles loading and empty states without implying unchecked passwords are safe', async () => {
    let root;
    await act(async () => { root = create(<SecurityDashboard snapshot={initial} busy onEdit={() => {}} />); });
    expect(texts(root)).toContain('Updating password checks');
    expect(texts(root)).not.toContain('Alpha');
    await act(async () => { root.update(<SecurityDashboard snapshot={{ ...initial, payload: { ...initial.payload, entries: [] } }} busy={false} onEdit={() => {}} />); });
    expect(texts(root)).toContain('No credential passwords to analyze');
    await act(async () => { root.unmount(); });
  });
});
