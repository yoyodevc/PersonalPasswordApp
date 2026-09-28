import * as SecureStore from 'expo-secure-store';
import { ACCOUNT_STORAGE_KEY, clearAccountCredentials, secureAccountStorage } from './account-client';

jest.mock('react-native-url-polyfill/auto', () => ({}));
jest.mock('@supabase/supabase-js', () => ({ createClient: jest.fn(), processLock: jest.fn() }));
jest.mock('expo-secure-store', () => ({ WHEN_UNLOCKED_THIS_DEVICE_ONLY: 1, getItemAsync: jest.fn(), setItemAsync: jest.fn(), deleteItemAsync: jest.fn() }));

describe('native account credential storage', () => {
  beforeEach(() => jest.clearAllMocks());
  it('uses platform secure storage and propagates failures without a plaintext fallback', async () => {
    (SecureStore.getItemAsync as jest.Mock).mockResolvedValue('PrivateToken');
    expect(await secureAccountStorage.getItem(ACCOUNT_STORAGE_KEY)).toBe('PrivateToken');
    await secureAccountStorage.setItem(ACCOUNT_STORAGE_KEY, 'PrivateToken');
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith(ACCOUNT_STORAGE_KEY, 'PrivateToken', { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
    (SecureStore.setItemAsync as jest.Mock).mockRejectedValue(new Error('secure storage failed'));
    await expect(secureAccountStorage.setItem(ACCOUNT_STORAGE_KEY, 'PrivateToken')).rejects.toThrow('secure storage failed');
  });
  it('attempts to clear every session credential even if one deletion fails', async () => {
    (SecureStore.deleteItemAsync as jest.Mock).mockRejectedValueOnce(new Error('failed')).mockResolvedValue(undefined);
    await expect(clearAccountCredentials()).rejects.toThrow('Unable to clear');
    expect((SecureStore.deleteItemAsync as jest.Mock).mock.calls.map(([key]) => key)).toEqual([ACCOUNT_STORAGE_KEY, `${ACCOUNT_STORAGE_KEY}-code-verifier`, `${ACCOUNT_STORAGE_KEY}-user`]);
  });
});
