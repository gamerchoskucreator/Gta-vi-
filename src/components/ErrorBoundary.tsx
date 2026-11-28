import React, { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    errorMessage: '',
  };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Meridian Runtime Error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 bg-[#0b0f17] text-slate-100 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#0f172a] border border-rose-500/40 rounded-xl p-6 space-y-4 shadow-2xl">
            <h1 className="font-display text-xl font-bold text-rose-400">
              Meridian: Open Horizon
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              The simulation encountered a recoverable runtime error.
            </p>
            <div className="bg-slate-950 border border-white/10 rounded-lg p-3 text-xs font-mono-num text-slate-400 break-words max-h-32 overflow-y-auto">
              {this.state.errorMessage}
            </div>
            <button
              onClick={() => window.location.reload()}
              className="w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-colors"
            >
              Reload Game
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
