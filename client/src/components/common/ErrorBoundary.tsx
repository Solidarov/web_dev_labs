import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

// React can catch rendering errors only in a class component
export default class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Rendering error:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return <p role="alert">Щось пішло не так. Оновіть сторінку або перейдіть на іншу.</p>;
    }
    return this.props.children;
  }
}
