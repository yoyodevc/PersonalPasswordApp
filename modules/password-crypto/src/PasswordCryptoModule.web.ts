import { registerWebModule, NativeModule } from 'expo';

// PasswordCryptoModule is not available on the web platform.
class PasswordCryptoModule extends NativeModule<{}> {}

export default registerWebModule(PasswordCryptoModule, 'PasswordCryptoModule');
