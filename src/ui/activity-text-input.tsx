import { createContext, useContext } from 'react';
import { TextInput, type TextInputProps } from 'react-native';

export const InputActivityContext = createContext<(() => void) | null>(null);

export function ActivityTextInput({ onChangeText, ...props }: TextInputProps) {
  const recordActivity = useContext(InputActivityContext);
  return <TextInput {...props} onChangeText={(text) => {
    recordActivity?.();
    onChangeText?.(text);
  }} />;
}
