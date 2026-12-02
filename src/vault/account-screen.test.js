import React from 'react';
import { act, create } from 'react-test-renderer';
import { StyleSheet } from 'react-native';
import AccountScreen from '../../app/account';
import { useAccount } from './account-context';
import { SafeAreaView } from 'react-native-safe-area-context';
import { theme } from '../ui/theme';

jest.mock('./account-context', () => ({ useAccount: jest.fn() }));
jest.mock('expo-router', () => ({ router: { replace: jest.fn() } }));

it.each(['light', 'dark'])('renders account loading, unavailable, error and signed-in states in %s mode', async (scheme) => {
  const appearance = jest.spyOn(require('react-native'), 'useColorScheme').mockReturnValue(scheme);
  const palette = theme[scheme];
  const account = { status: 'starting', user: null, busy: false, error: null, message: null, signIn: jest.fn(), signUp: jest.fn(), signOut: jest.fn() };
  useAccount.mockImplementation(() => account);
  let root;
  await act(async () => { root = create(<AccountScreen />); });
  const refresh = async () => { await act(async () => { root.update(<AccountScreen />); }); };
  try {
    expect(StyleSheet.flatten(root.root.findByType(SafeAreaView).props.style).backgroundColor).toBe(palette.background);
    expect(root.root.findByProps({ accessibilityLabel: 'Loading account' }).props.color).toBe(palette.progress);
    account.status = 'unconfigured';
    await refresh();
    const unavailable = root.root.findByProps({ children: 'Account setup is not available yet. You can keep using your local vault.' });
    expect(StyleSheet.flatten(unavailable.props.style).color).toBe(palette.text);
    expect(root.root.findAllByProps({ accessibilityLabel: 'Loading account' })).toHaveLength(0);

    account.status = 'signed-out';
    await refresh();
    for (const label of ['Account email', 'Account password']) {
      const input = root.root.findByProps({ accessibilityLabel: label });
      expect(StyleSheet.flatten(input.props.style).color).toBe(palette.text);
      expect(input.props.placeholderTextColor).toBe(palette.border);
    }
    account.busy = true;
    await refresh();
    expect(root.root.findByProps({ accessibilityLabel: 'Updating account' }).props.color).toBe(palette.progress);
    expect(root.root.findByProps({ accessibilityLabel: 'Sign in to account' }).props.accessibilityState.disabled).toBe(true);
    account.busy = false;
    account.error = 'Synthetic sign-in failure';
    await refresh();
    const error = root.root.findByProps({ children: account.error });
    expect(error.props.accessibilityRole).toBe('alert');
    expect(StyleSheet.flatten(error.props.style).color).toBe(palette.text);

    account.status = 'signed-in';
    account.user = { id: 'synthetic-owner', email: 'fixture@example.invalid' };
    account.error = null;
    await refresh();
    expect(root.root.findAllByProps({ children: 'Synthetic sign-in failure' })).toHaveLength(0);
    expect(root.root.findAllByProps({ accessibilityLabel: 'Updating account' })).toHaveLength(0);
    const owner = root.root.findAll((node) => Array.isArray(node.props.children) && node.props.children[0] === 'Signed in as ')[0];
    expect(owner).toBeDefined();
    expect(StyleSheet.flatten(owner.props.style).color).toBe(palette.text);
    expect(root.root.findAllByProps({ accessibilityLabel: 'Account password' })).toHaveLength(0);
  } finally {
    await act(async () => { root.unmount(); });
    appearance.mockRestore();
  }
});

it('uses a separate masked account password and clears it when sign-in starts', async () => {
  const signIn = jest.fn().mockResolvedValue(undefined);
  useAccount.mockReturnValue({ status: 'signed-out', user: null, busy: false, error: null, message: null, signIn, signUp: jest.fn(), signOut: jest.fn() });
  let root;
  await act(async () => { root = create(<AccountScreen />); });
  const input = () => root.root.findAllByProps({ accessibilityLabel: 'Account password' })[0];
  expect(input().props.secureTextEntry).toBe(true);
  await act(async () => {
    root.root.findAllByProps({ accessibilityLabel: 'Account email' })[0].props.onChangeText('person@example.com');
    input().props.onChangeText('AccountPasswordOnly');
  });
  await act(async () => { root.root.findAllByProps({ accessibilityLabel: 'Sign in to account' })[0].props.onPress(); });
  expect(signIn).toHaveBeenCalledWith('person@example.com', 'AccountPasswordOnly');
  expect(input().props.value).toBe('');
  expect(JSON.stringify(root.toJSON())).not.toContain('AccountPasswordOnly');
  await act(async () => { root.unmount(); });
});

it('exposes disabled and busy account actions and shows when sign-in becomes available', async () => {
  const account = { status: 'signed-out', user: null, busy: false, error: null, message: null, signIn: jest.fn(), signUp: jest.fn(), signOut: jest.fn() };
  useAccount.mockReturnValue(account);
  let root;
  await act(async () => { root = create(<AccountScreen />); });
  const actions = () => root.root.findAllByProps({ accessibilityRole: 'button' }).filter(node => node.props.disabled !== undefined);
  expect(actions()).toHaveLength(2);
  for (const button of actions()) {
    expect(button.props.accessibilityState).toEqual({ disabled: true, busy: false });
    expect(button.props.focusable).toBe(false);
    expect(StyleSheet.flatten(button.props.style).backgroundColor).toBe(theme.light.disabledContainer);
  }
  await act(async () => {
    root.root.findAllByProps({ accessibilityLabel: 'Account email' })[0].props.onChangeText('person@example.com');
    root.root.findAllByProps({ accessibilityLabel: 'Account password' })[0].props.onChangeText('AccountPasswordOnly');
  });
  for (const button of actions()) {
    expect(button.props.disabled).toBe(false);
    expect(button.props.accessibilityState).toEqual({ disabled: false, busy: false });
    expect(StyleSheet.flatten(button.props.style).backgroundColor).not.toBe(theme.light.disabledContainer);
  }
  for (const button of actions()) {
    expect(button.props.focusable).toBe(true);
    const resting = StyleSheet.flatten(button.props.style).borderColor;
    await act(async () => { button.props.onFocus(); });
    const focused = StyleSheet.flatten(button.props.style).borderColor;
    expect(focused).not.toBe(resting);
    expect([theme.light.onPrimary, theme.light.onSurface]).toContain(focused);
    await act(async () => { button.props.onBlur(); });
    expect(StyleSheet.flatten(button.props.style).borderColor).toBe(resting);
  }
  account.busy = true;
  await act(async () => { root.update(<AccountScreen />); });
  for (const button of actions()) {
    expect(button.props.disabled).toBe(true);
    expect(button.props.accessibilityState).toEqual({ disabled: true, busy: true });
    expect(button.props.focusable).toBe(false);
  }
  account.user = { email: 'person@example.com' };
  await act(async () => { root.update(<AccountScreen />); });
  expect(actions()).toHaveLength(3);
  for (const button of actions()) {
    expect(button.props.disabled).toBe(true);
    expect(button.props.accessibilityState).toEqual({ disabled: true, busy: true });
    expect(button.props.focusable).toBe(false);
    expect(StyleSheet.flatten(button.props.style).backgroundColor).toBe(theme.light.disabledContainer);
  }
  await act(async () => { root.unmount(); });
});
