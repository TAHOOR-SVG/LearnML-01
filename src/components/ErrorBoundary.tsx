import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  public state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected rendering error occurred.',
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Learnbit ErrorBoundary caught error:', error, info);
  }

  private handleReset = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[60vh] flex items-center justify-center px-4 py-12">
          <div className="max-w-md w-full rounded-[18px] border border-[#DCE4DF] bg-white p-6 text-center shadow-xs">
            <div className="mx-auto w-11 h-11 rounded-[12px] bg-[#FFF0E3] border border-[#E8C5AB] flex items-center justify-center text-[#B45309] mb-4">
              <AlertTriangle className="w-5 h-5" aria-hidden="true" />
            </div>
            <h2 className="text-lg font-extrabold text-[#14213D]">
              Something went wrong
            </h2>
            <p className="mt-2 text-sm text-[#334155]">
              {this.state.errorMessage}
            </p>
            <div className="mt-5 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={this.handleReset}
                className="cta-lime inline-flex items-center gap-2 px-4 py-2 rounded-[10px] text-sm font-bold min-h-[44px] cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>Try Again</span>
              </button>
              <a
                href="/"
                className="inline-flex items-center px-4 py-2 rounded-[10px] text-sm font-semibold border border-[#DCE4DF] bg-white text-[#14213D] hover:border-[#086B57] transition-colors min-h-[44px]"
              >
                Return Home
              </a>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
