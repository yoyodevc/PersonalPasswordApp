import { type ButtonProps } from 'react-native';
import { Button } from './kit';

type Props = Pick<ButtonProps, 'title' | 'onPress' | 'disabled'>;

export default function ActionButton({ title, onPress, disabled = false }: Props) {
  return <Button variant="primary" title={title} onPress={onPress ? () => onPress(undefined as never) : undefined} disabled={disabled} />;
}
