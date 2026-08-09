import React, { Component } from "react";
interface EBState {
  hasError: boolean;
  error: Error | null;
  location: string;
}
export class PageErrorBoundary extends Component<
  { children: React.ReactNode; location: string },
  EBState
> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false, error: null, location: props.location };
  }
  static getDerivedStateFromProps(props: { location: string }, state: EBState) {
    if (state.hasError && props.location !== state.location) {
      return { hasError: false, error: null, location: props.location };
    }
    return { location: props.location };
  }
  static getDerivedStateFromError(error: Error): Partial<EBState> {
    return { hasError: true, error };
  }
  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error("[PageErrorBoundary] caught:", error, info.componentStack);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            minHeight: "60vh",
            gap: 16,
            padding: 32,
          }}
        >
          {" "}
          <div style={{ fontSize: 40 }}>⚠️</div>{" "}
          <p
            style={{
              fontWeight: 700,
              fontSize: 18,
              color: "#ffffff",
              textAlign: "center",
            }}
          >
            Something went wrong
          </p>{" "}
          <p
            style={{
              fontSize: 13,
              color: "#888",
              textAlign: "center",
              maxWidth: 400,
            }}
          >
            {" "}
            {this.state.error?.message ||
              "An unexpected error occurred in this page."}{" "}
          </p>{" "}
          <button
            onClick={() => this.setState({ hasError: false, error: null })}
            style={{
              marginTop: 8,
              padding: "10px 24px",
              borderRadius: 12,
              background: "#ffffff",
              color: "#fff",
              fontWeight: 600,
              border: "none",
              cursor: "pointer",
              fontSize: 14,
            }}
          >
            {" "}
            Try Again{" "}
          </button>{" "}
        </div>
      );
    }
    return this.props.children;
  }
}
