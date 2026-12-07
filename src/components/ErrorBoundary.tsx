import React from 'react';
import { RefreshCw, AlertTriangle } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let displayMsg = error?.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(displayMsg) as { error?: string; operationType?: string; path?: string };
      if (parsed.error) {
        displayMsg = `Cloud sync issue (${parsed.operationType || 'operation'} on ${parsed.path || 'workspace'}): ${parsed.error}`;
      }
    } catch {
      // keep raw message
    }
    return { hasError: true, message: displayMsg };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('[HerbaRAJ ErrorBoundary]', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="h-screen w-screen herba-shell-bg flex items-center justify-center p-6 text-[#E3EED4]">
          <div className="max-w-md w-full rounded-2xl bg-[#163626] border border-[#AEC3B0]/25 p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-amber-500/20 text-amber-300 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-[#F5F9EF]">Workspace Sync Interrupted</h2>
                <p className="text-xs text-[#AEC3B0]">HerbaRAJ caught an unexpected error safely.</p>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-[#E3EED4]/90 bg-[#0F2A1D] rounded-xl p-3 border border-[#AEC3B0]/15 break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#6B9071] px-4 py-2.5 text-xs font-bold text-[#F5F9EF] hover:bg-[#375534] transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Reload Workspace
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
