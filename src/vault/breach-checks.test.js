import React from 'react';
import { Alert, Text } from 'react-native';
import { act, create } from 'react-test-renderer';
import { BreachChecks } from './breach-checks';
import { checkPwnedPassword } from './pwned-passwords';

jest.mock('./pwned-passwords', () => ({ checkPwnedPassword: jest.fn() }));
const entry = { id: 'login', title: 'Login', username: '', password: 'SyntheticSecret16', url: '', notes: '', favorite: false, createdUtc: '2026-09-28T00:00:00.000Z', updatedUtc: '2026-09-28T00:00:00.000Z' };
const snapshot = { status: 'unlocked', dirty: false, payload: { entries: [entry, { ...entry, kind: 'note', id: 'note', title: 'PrivateNote', password: '' }] } };
const texts = (root) => root.root.findAllByType(Text).map((node) => node.props.children).flat(Infinity).join(' ');
let alert;
beforeEach(() => { jest.clearAllMocks(); alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {}); });
afterEach(() => { alert.mockRestore(); });

async function confirm(root) {
  await act(async () => { root.root.findAllByProps({ accessibilityLabel: 'Check breaches for Login' })[0].props.onPress(); });
  await act(async () => { alert.mock.calls.at(-1)[2].find((button) => button.text === 'Check').onPress(); });
}

it('requires explicit confirmation and shows masked results with edit navigation', async () => {
  let root;
  const onEdit = jest.fn();
  checkPwnedPassword.mockResolvedValue('compromised');
  await act(async () => { root = create(<BreachChecks snapshot={snapshot} onEdit={onEdit} />); });
  expect(checkPwnedPassword).not.toHaveBeenCalled();
  expect(texts(root)).toContain('Not checked');
  expect(texts(root)).not.toContain(entry.password);
  expect(texts(root)).not.toContain('PrivateNote');
  await act(async () => { root.root.findAllByProps({ accessibilityLabel: 'Check breaches for Login' })[0].props.onPress(); });
  expect(checkPwnedPassword).not.toHaveBeenCalled();
  expect(alert.mock.calls[0][2][0].text).toBe('Cancel');
  await act(async () => { alert.mock.calls[0][2][1].onPress(); });
  expect(checkPwnedPassword).toHaveBeenCalledTimes(1);
  expect(texts(root)).toContain('Found in known breaches');
  await act(async () => { root.root.findAllByProps({ accessibilityLabel: 'Change breached password for Login' })[0].props.onPress(); });
  expect(onEdit).toHaveBeenCalledWith('login');
  await act(async () => { root.unmount(); });
});

it('aborts and rejects stale responses after password edits or lock', async () => {
  let root;
  let resolve;
  checkPwnedPassword.mockImplementation(() => new Promise((done) => { resolve = done; }));
  await act(async () => { root = create(<BreachChecks snapshot={snapshot} onEdit={() => {}} />); });
  await confirm(root);
  const firstSignal = checkPwnedPassword.mock.calls[0][1];
  expect(texts(root)).toContain('Checking');
  const edited = { ...snapshot, payload: { entries: [{ ...entry, password: 'ChangedSecret16' }] } };
  await act(async () => { root.update(<BreachChecks snapshot={edited} onEdit={() => {}} />); });
  expect(firstSignal.aborted).toBe(true);
  await act(async () => { resolve('compromised'); });
  expect(texts(root)).toContain('Not checked');
  expect(texts(root)).not.toContain('Found in known breaches');
  await confirm(root);
  const secondSignal = checkPwnedPassword.mock.calls[1][1];
  await act(async () => { root.update(<BreachChecks snapshot={{ status: 'locked' }} onEdit={() => {}} />); });
  expect(secondSignal.aborted).toBe(true);
  await act(async () => { alert.mock.calls.at(-1)[2].find((button) => button.text === 'Check').onPress(); });
  expect(checkPwnedPassword).toHaveBeenCalledTimes(2);
  await act(async () => { resolve('compromised'); });
  expect(root.toJSON()).toBeNull();
  await act(async () => { root.unmount(); });
});
