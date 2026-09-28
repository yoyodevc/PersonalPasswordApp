import React from 'react';
import { act, create } from 'react-test-renderer';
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
