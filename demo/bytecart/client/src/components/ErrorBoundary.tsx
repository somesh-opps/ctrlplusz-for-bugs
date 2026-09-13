import { cn } from "@/lib/utils";
import { AlertTriangle, Home, RotateCcw } from "lucide-react";
import { Component, ReactNode, ErrorInfo } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("[ByteCart ErrorBoundary caught error]:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex items-center justify-center min-h-screen p-8 bg-background">
          <div className="flex flex-col items-center text-center w-full max-w-lg p-8">
            <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-[#f8e3df] text-[#ac6859]">
              <AlertTriangle className="h-9 w-9" />
            </div>

            <h2 className="text-2xl font-semibold mb-3 tracking-tight">Something went wrong</h2>

            <p className="text-sm text-muted-foreground max-w-sm mb-8 leading-relaxed">
              We encountered an unexpected issue while loading this page. Please try refreshing or return to the store.
            </p>

            <div className="flex items-center gap-3">
              <button
                onClick={() => window.location.reload()}
                className={cn(
                  "flex items-center gap-2 px-5 py-2.5 rounded-full font-medium text-sm",
                  "bg-primary text-primary-foreground",
                  "hover:opacity-90 cursor-pointer transition"
                )}
              >
                <RotateCcw size={15} />
                Reload Page
              </button>
              <a
                href="/"
                className={cn(
                  "flex items-center gap-2 px-5 py-2.5 rounded-full font-medium text-sm border border-input",
                  "hover:bg-accent hover:text-accent-foreground cursor-pointer transition"
                )}
              >
                <Home size={15} />
                Back to Store
              </a>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
