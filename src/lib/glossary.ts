export const GLOSSARY = {
  "oauth-app": "The app you register with a provider. It gives you a client ID and secret and decides what your users see when they connect.",
  "redirect-uri": "The address the provider sends users back to after they approve access. For Composio, copy it from your auth config page.",
  scopes: "The permissions your app asks for, such as reading email. Some scopes trigger extra review.",
  "consent-screen": "The page your users see when they approve access. It shows your app's name and the permissions requested.",
  "client-secret": "A password for your OAuth app. Keep it out of code and share it only with Composio.",
  casa: "Cloud Application Security Assessment: an independent security review Google requires for some restricted scopes.",
  "app-review": "The provider's check of your app before it can be used by the public.",
  "auth-config": "Composio's record of how your users connect to an app: which OAuth app and scopes to use.",
} as const;

export type GlossaryId = keyof typeof GLOSSARY;
