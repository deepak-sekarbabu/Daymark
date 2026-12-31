import { Component } from 'react';
import { CircleAlert, RotateCcw } from 'lucide-react';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error('Daymark page error', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="card mx-auto max-w-xl px-6 py-10 text-center">
          <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl border-2 border-line bg-coral text-on-accent shadow-pop-sm">
            <CircleAlert size={26} strokeWidth={2.4} aria-hidden="true" />
          </div>
          <h2 className="text-2xl font-extrabold tracking-[-0.025em]">
            Something went sideways.
          </h2>
          <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-soft">
            This page hit an unexpected error. Your saved data is still on this device.
          </p>
          <button
            type="button"
            className="btn btn-primary mt-6"
            onClick={() => window.location.reload()}
          >
            <RotateCcw size={17} strokeWidth={2.5} aria-hidden="true" />
            Reload Daymark
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
