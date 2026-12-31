import { Component, type ErrorInfo, type ReactNode } from "react";
import { Link } from "react-router";

type Props = { children: ReactNode; resetKey?: string };
type State = { hasError: boolean };

export default class AppErrorBoundary extends Component<Props, State> {
  override state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  override componentDidUpdate(previousProps: Props) {
    if (this.state.hasError && previousProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false });
    }
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(
      "StockFlow page rendering failed",
      error,
      info.componentStack,
    );
  }

  private recover = () => {
    this.setState({ hasError: false });
    window.location.reload();
  };

  override render() {
    if (this.state.hasError) {
      return (
        <main
          id="main-content"
          tabIndex={-1}
          className="flex min-h-screen items-center justify-center bg-slate-50 px-5 py-12"
        >
          <section className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-xl shadow-slate-900/[0.05] sm:p-10">
            <span
              aria-hidden="true"
              className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-rose-50 text-2xl text-rose-700"
            >
              !
            </span>
            <p className="mt-6 text-xs font-bold uppercase tracking-[0.18em] text-rose-700">
              Something went wrong
            </p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">
              This page couldn’t finish loading.
            </h1>
            <p className="mt-3 text-sm leading-6 text-slate-500">
              Your data has not been changed by this display error. You can try
              the page again or return to your StockFlow workspace.
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <button
                className="sf-btn sf-btn-primary"
                onClick={this.recover}
                type="button"
              >
                Reload page
              </button>
              <Link className="sf-btn sf-btn-secondary" to="/dashboard">
                Go to dashboard
              </Link>
            </div>
          </section>
        </main>
      );
    }
    return this.props.children;
  }
}
