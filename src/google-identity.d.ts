export {}

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (options: {
            client_id: string
            callback: (response: { credential: string }) => void
            auto_select?: boolean
          }) => void
          renderButton: (
            parent: HTMLElement,
            options: {
              theme?: 'outline' | 'filled_blue' | 'filled_black'
              size?: 'large' | 'medium' | 'small'
              text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin'
              shape?: 'rectangular' | 'pill' | 'circle' | 'square'
              width?: number
            },
          ) => void
        }
      }
    }
    firebase?: {
      initializeApp: (options: Record<string, string>) => unknown
      auth: ((() => {
        createUserWithEmailAndPassword: (email: string, password: string) => Promise<{ user: { getIdToken: () => Promise<string>; updateProfile: (options: { displayName: string }) => Promise<void> } }>
        signInWithEmailAndPassword: (email: string, password: string) => Promise<{ user: { getIdToken: () => Promise<string> } }>
        signInWithPopup: (provider: unknown) => Promise<{ user: { getIdToken: () => Promise<string> } | null }>
        signInWithRedirect: (provider: unknown) => Promise<void>
        getRedirectResult: () => Promise<{ user: { getIdToken: () => Promise<string> } | null } | null>
        signOut: () => Promise<void>
      }) & {
        GoogleAuthProvider: new () => unknown
      })
    }
  }
}
