"use client";

import React from "react";

interface Props {
  fallback: React.ReactNode;
  resetKey: string;
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
}

export class AvatarErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidUpdate(prevProps: Props): void {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false });
    }
  }

  componentDidCatch(): void {
    // Silently fall back to procedural SVG avatar
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

