import { StrictMode } from 'react'
import ReactDOM from 'react-dom/client'
import { RouterProvider, createRouter } from '@tanstack/react-router'

import * as TanStackQueryProvider from './presentation/provider/integrations/tanstack-query/root-provider.tsx'
// Import the generated route tree
import { routeTree } from './routeTree.gen'

import './styles/styles.css'
import reportWebVitals from './reportWebVitals.ts'
import { RepositoryProvider } from './di/RepositoriesProvider.tsx'
import {
  ThemeProvider,
  useTheme,
} from './presentation/provider/theme/ThemeProvider.tsx'
import {
  AuthProvider,
  useAuth,
} from './presentation/provider/auth/auth-provider.tsx'
import { CvUploadQueueProvider } from './presentation/provider/cv-upload/CvUploadQueueContext.tsx'
import { env } from './env'
import { Toaster } from 'sonner'
import { overwriteGetLocale } from './paraglide/runtime.js'
import { resolvePreferredLocale } from './shared/locale'

overwriteGetLocale(resolvePreferredLocale)

async function enableMocking() {
  if (import.meta.env.DEV && env.VITE_APP_ENABLE_MSW === 'true') {
    const { worker } = await import('./mocks/browser')
    return worker.start({
      onUnhandledRequest: 'bypass',
      serviceWorker: {
        url: '/mockServiceWorker.js',
      },
    })
  }
  return Promise.resolve()
}

// Create a new router instance

const TanStackQueryProviderContext = TanStackQueryProvider.getContext()
const router = createRouter({
  routeTree,
  context: {
    ...TanStackQueryProviderContext,
    auth: undefined!,
  },
  defaultPreload: 'intent',
  scrollRestoration: true,
  defaultStructuralSharing: true,
  defaultPreloadStaleTime: 0,
})

// Register the router instance for type safety
declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

export const InnerApp = () => {
  const auth = useAuth()
  return (
    <RouterProvider
      router={router}
      context={{
        ...TanStackQueryProviderContext,
        auth,
      }}
    />
  )
}

const DEFAULT_TOAST_DURATION = 4000

function ThemedToaster() {
  const { theme } = useTheme()
  return (
    <Toaster
      position="top-right"
      richColors
      theme={theme}
      duration={DEFAULT_TOAST_DURATION}
      toastOptions={{
        style: {
          ['--toast-duration' as string]: `${DEFAULT_TOAST_DURATION}ms`,
        },
      }}
    />
  )
}

// Render the app
enableMocking().then(() => {
  const rootElement = document.getElementById('app')
  if (rootElement && !rootElement.innerHTML) {
    const root = ReactDOM.createRoot(rootElement)
    root.render(
      <StrictMode>
        <ThemeProvider>
          <RepositoryProvider>
            <TanStackQueryProvider.Provider {...TanStackQueryProviderContext}>
              <AuthProvider>
                <CvUploadQueueProvider>
                  <InnerApp />
                  <ThemedToaster />
                </CvUploadQueueProvider>
              </AuthProvider>
            </TanStackQueryProvider.Provider>
          </RepositoryProvider>
        </ThemeProvider>
      </StrictMode>,
    )
  }
})

// If you want to start measuring performance in your app, pass a function
// to log results (for example: reportWebVitals(console.log))
// or send to an analytics endpoint. Learn more: https://bit.ly/CRA-vitals
reportWebVitals()
