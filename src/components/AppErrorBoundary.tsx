import { Component, type ErrorInfo, type ReactNode } from 'react'

type AppErrorBoundaryProps = {
  children: ReactNode
}

type AppErrorBoundaryState = {
  error: Error | null
}

export class AppErrorBoundary extends Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
  state: AppErrorBoundaryState = { error: null }

  static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('App crashed during render', error, info.componentStack)
  }

  render() {
    if (this.state.error) {
      return (
        <div className="phone">
          <main className="screen screen--app-splash screen--app-error">
            <img
              className="app-splash__logo"
              src={`${import.meta.env.BASE_URL}ehwhere_icon.jpg`}
              alt=""
              width={72}
              height={72}
              decoding="async"
            />
            <h1 className="app-error__title">Something went wrong</h1>
            <p className="app-error__text">Refresh the page to try again.</p>
            <button
              type="button"
              className="app-error__retry"
              onClick={() => window.location.assign(import.meta.env.BASE_URL)}
            >
              Reload app
            </button>
          </main>
        </div>
      )
    }

    return this.props.children
  }
}