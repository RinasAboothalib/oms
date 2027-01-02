import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    let msg = error.message || 'An unexpected error occurred.';
    if (msg.startsWith('{') && msg.includes('"operationType"')) {
      try {
        const parsed = JSON.parse(msg);
        msg = `Database access error (${parsed.operationType} on ${parsed.path ?? 'resource'}): ${parsed.error}`;
      } catch {
        // leave raw
      }
    }
    return { hasError: true, message: msg };
  }

  componentDidCatch(error: Error) {
    console.error('OMS ErrorBoundary caught error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-full flex items-center justify-center p-6 bg-[#eef0f2] text-[#12151a]">
          <div className="max-w-md w-full rounded-[24px] bg-white/85 backdrop-blur-xl p-8 shadow-lg border border-black/10 text-center space-y-4">
            <div className="h-12 w-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mx-auto">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h1 className="text-lg font-bold">Something went wrong</h1>
            <p className="text-sm text-[#4a525d] leading-relaxed break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 rounded-full bg-[#12151a] text-white px-5 py-2.5 text-sm font-semibold hover:opacity-90 transition-opacity cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" />
              Reload Application
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
