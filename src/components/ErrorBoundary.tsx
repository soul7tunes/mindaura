import { Component, type ReactNode } from 'react';
import { clearAllLocalData } from '../utils/storage';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

/** Last-resort guard: a render crash offers local-data reset instead of a
 * permanent white screen. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error): void {
    console.error('MindAura render error', error);
  }

  private reset = (): void => {
    clearAllLocalData();
    window.location.reload();
  };

  render(): ReactNode {
    if (!this.state.hasError) return this.props.children;
    return (
      <div
        role="alert"
        style={{
          minHeight: '100dvh',
          display: 'grid',
          placeItems: 'center',
          padding: 24,
          textAlign: 'center',
        }}
      >
        <div>
          <h1>MindAura</h1>
          <p>Something went wrong. Resetting local data usually fixes it.</p>
          <button type="button" onClick={this.reset} style={{ minHeight: 44, padding: '0 20px' }}>
            Reset local data &amp; reload
          </button>
        </div>
      </div>
    );
  }
}
