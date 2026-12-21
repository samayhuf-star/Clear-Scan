import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ERROR_FALLBACK, errorBoundaryStateFromError } from '../lib/errorFallback';
import { Press } from './Press';

type Props = { children: React.ReactNode };
type State = { failed: boolean };

/** Clean recovery UI used by the class boundary and Expo Router's route boundary. */
export function ErrorFallback({ onRetry }: { onRetry: () => void }) {
  return (
    <View style={s.root} accessibilityRole="alert">
      <Text style={s.title}>{ERROR_FALLBACK.title}</Text>
      <Text style={s.body}>{ERROR_FALLBACK.body}</Text>
      <Press onPress={onRetry} style={s.btn} accessibilityLabel={ERROR_FALLBACK.retry}>
        <Text style={s.btnText}>{ERROR_FALLBACK.retry}</Text>
      </Press>
    </View>
  );
}

/** Top-level React error boundary. Catches render failures so startup cannot stay on a blank screen. */
export class AppErrorBoundary extends React.Component<Props, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return errorBoundaryStateFromError();
  }

  private retry = () => {
    this.setState({ failed: false });
  };

  render() {
    if (this.state.failed) return <ErrorFallback onRetry={this.retry} />;
    return this.props.children;
  }
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#062A2A', alignItems: 'center', justifyContent: 'center', padding: 28, gap: 14 },
  title: { color: '#fff', fontSize: 24, fontWeight: '800', textAlign: 'center' },
  body: { color: '#C8ECE6', fontSize: 16, lineHeight: 23, textAlign: 'center' },
  btn: { marginTop: 8, backgroundColor: '#0E8F7E', paddingHorizontal: 28, paddingVertical: 14, borderRadius: 999 },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 16 },
});
