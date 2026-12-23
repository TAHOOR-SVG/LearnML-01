import React from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw, ArrowLeft } from 'lucide-react';
import { BittyMascot } from '../../brand/BittyMascot';

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class AdminErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected interface error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('[AdminErrorBoundary]', error);
  }

  handleReload = () => {
    this.setState({ hasError: false, errorMessage: '' });
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-[#FCFAF6] text-[#141329] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#E4E0F0] rounded-2xl p-8 text-center shadow-sm">
          <div className="flex justify-center mb-4">
            <BittyMascot expression="thinking" size={64} />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-[#141329] mb-2">
            Admin view encountered an issue
          </h1>
          <p className="text-sm text-[#5C5A76] mb-6 leading-relaxed">
            This screen could not be rendered safely. Try refreshing the page or returning to the main Learnbit site.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#C1FA48] hover:bg-[#B4F236] border border-[#89C217] text-[#141329] text-sm font-semibold transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Reload page
            </button>
            <Link
              to="/"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#F5F2FB] hover:bg-[#E4E0F0]/60 border border-[#E4E0F0] text-[#363450] text-sm font-medium transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Learnbit Home
            </Link>
          </div>
        </div>
      </div>
    );
  }
}
