"use client";

/**
 * Catches render errors below it and shows a recoverable message.
 *
 * Wraps the whole app in `ClientProviders`: without it, one throwing
 * component blanks the entire page rather than its own corner of it.
 */
import React, { Component, ErrorInfo, ReactNode } from "react";
import { AlertTriangle } from "lucide-react";

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

/**
 * Error Boundary Component
 * Catches JavaScript errors anywhere in the child component tree and displays a fallback UI
 */
export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    // Update state so the next render will show the fallback UI
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    // Log error to console for debugging
    console.error("ErrorBoundary caught an error:", error, errorInfo);

    // You can also log the error to an error reporting service here
    // Example: logErrorToService(error, errorInfo);
  }

  handleReset = (): void => {
    this.setState({ hasError: false, error: null });
  };

  render(): ReactNode {
    if (this.state.hasError) {
      // Custom fallback UI if provided
      if (this.props.fallback) {
        return this.props.fallback;
      }

      // Default fallback UI
      return (
        <div className="min-h-screen flex items-center justify-center bg-canvas px-4">
          <div className="max-w-md w-full bg-white rounded-lg shadow-lg p-8">
            <div className="flex items-center justify-center w-16 h-16 mx-auto bg-tone-danger-bg rounded-full mb-4">
              <AlertTriangle className="w-8 h-8 text-tone-danger" />
            </div>

            <h1 className="text-2xl font-bold text-ink text-center mb-2">
              Oops! Something went wrong
            </h1>

            <p className="text-body text-center mb-6">
              We encountered an unexpected error. Please try refreshing the page.
            </p>

            {process.env.NODE_ENV === "development" && this.state.error && (
              <div className="mb-6 p-4 bg-tone-danger-bg border border-tone-danger/20 rounded-md">
                <p className="text-sm font-code text-tone-danger break-all">
                  {this.state.error.toString()}
                </p>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                onClick={this.handleReset}
                className="flex-1 px-4 py-2 bg-primary text-white rounded-md hover:bg-secondary transition-colors"
              >
                Try Again
              </button>
              <button
                // A whole new page, on purpose: this one has just crashed.
                // eslint-disable-next-line @next/next/no-location-assign-relative-destination
                onClick={() => window.location.href = "/"}
                className="flex-1 px-4 py-2 bg-border text-ink rounded-md hover:bg-edge transition-colors"
              >
                Go Home
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
