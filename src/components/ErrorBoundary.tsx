import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle, Terminal } from "lucide-react";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: "",
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || "Unexpected application error.",
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("PitchRoast 30 ErrorBoundary:", error, info);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-arena-950 px-4 py-12 text-slate-100">
        <div className="w-full max-w-lg rounded-2xl border border-rose-500/30 bg-arena-900 p-6 shadow-2xl">
          <div className="flex items-center gap-3 text-rose-400">
            <AlertTriangle className="h-6 w-6 shrink-0" />
            <h2 className="text-lg font-bold text-white">
              Arena Connection Error
            </h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate-300">
            {this.state.message}
          </p>
          <div className="mt-4 rounded-xl border border-white/[0.08] bg-arena-950 p-4 text-xs text-slate-300">
            <div className="mb-2 flex items-center gap-1.5 font-semibold text-ember-400">
              <Terminal className="h-3.5 w-3.5" />
              Quick Fix Checklist
            </div>
            <ol className="list-inside list-decimal space-y-1.5 text-slate-400">
              <li>
                Set <code className="text-slate-200">VITE_CONVEX_URL</code> in{" "}
                <code className="text-slate-200">.env.local</code> to your real
                Convex deployment URL.
              </li>
              <li>
                Run <code className="text-slate-200">npx convex dev</code> to
                push schema &amp; functions.
              </li>
              <li>
                Add <code className="text-slate-200">ASSEMBLYAI_API_KEY</code>{" "}
                in the Convex Dashboard Environment Variables.
              </li>
            </ol>
          </div>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 w-full rounded-xl bg-gradient-to-r from-ember-500 to-rose-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-110"
          >
            Reload Arena
          </button>
        </div>
      </div>
    );
  }
}
