import React from 'react';
import { act, create } from 'react-test-renderer';
import { StyleSheet } from 'react-native';
import AccountScreen from '../../app/account';
import { useAccount } from './account-context';

jest.mock('./account-context', () => ({ useAccount: jest.fn() }));
jest.mock('expo-router', () => ({ router: { replace: jest.fn() } }));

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
    expect(StyleSheet.flatten(button.props.style).backgroundColor).toBe('#526777');
  }
  await act(async () => {
    root.root.findAllByProps({ accessibilityLabel: 'Account email' })[0].props.onChangeText('person@example.com');
    root.root.findAllByProps({ accessibilityLabel: 'Account password' })[0].props.onChangeText('AccountPasswordOnly');
  });
  for (const button of actions()) {
    expect(button.props.disabled).toBe(false);
    expect(button.props.accessibilityState).toEqual({ disabled: false, busy: false });
    expect(StyleSheet.flatten(button.props.style).backgroundColor).toBe('#0F766E');
  }
  for (const button of actions()) {
    expect(button.props.focusable).toBe(true);
    await act(async () => { button.props.onFocus(); });
    expect(StyleSheet.flatten(button.props.style).borderColor).toBe('#FFFFFF');
    await act(async () => { button.props.onBlur(); });
    expect(StyleSheet.flatten(button.props.style).borderColor).toBe('transparent');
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
    expect(StyleSheet.flatten(button.props.style).backgroundColor).toBe('#526777');
  }
  await act(async () => { root.unmount(); });
});
