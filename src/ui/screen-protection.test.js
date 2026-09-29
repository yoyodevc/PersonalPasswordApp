const React = require('react');
const renderer = require('react-test-renderer');
const { usePreventScreenCapture } = require('expo-screen-capture');
const PasswordCryptoModule = require('../../modules/password-crypto/src/PasswordCryptoModule').default;
const RootLayout = require('../../app/_layout').default;

jest.mock('expo-screen-capture', () => ({ usePreventScreenCapture: jest.fn() }));
jest.mock('expo-router', () => ({ Stack: () => null }));
jest.mock('../vault/session-context', () => ({ SessionProvider: ({ children }) => children }));
jest.mock('../vault/account-context', () => ({ AccountProvider: ({ children }) => children }));
jest.mock('../../modules/password-crypto/src/PasswordCryptoModule', () => ({
  __esModule: true,
  default: { isSyntheticDemo: jest.fn() },
}));

test.each([
  ['actual vault package', false, true],
  ['separate native demo package', true, false],
  ['older native module', undefined, true],
])('screen capture protection for %s', async (_name, demo, protectedScreen) => {
  usePreventScreenCapture.mockClear();
  const demoCheck = PasswordCryptoModule.isSyntheticDemo;
  if (demo === undefined) PasswordCryptoModule.isSyntheticDemo = undefined;
  else demoCheck.mockReturnValue(demo);
  let tree;
  try {
    await renderer.act(async () => { tree = renderer.create(React.createElement(RootLayout)); });
    expect(usePreventScreenCapture).toHaveBeenCalledTimes(protectedScreen ? 1 : 0);
  } finally {
    PasswordCryptoModule.isSyntheticDemo = demoCheck;
    await renderer.act(async () => { tree?.unmount(); });
  }
});
