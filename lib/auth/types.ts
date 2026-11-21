// Shared TypeScript types for the auth server actions and their forms.

export type ActionState = {
  error: string | null
  message?: string | null
  fieldErrors?: Record<string, string> | null
}
