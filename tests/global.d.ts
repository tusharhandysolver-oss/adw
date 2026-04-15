export {};

declare global {
  var __ADW_TEST_AUTH__:
    | {
        currentUser?: {
          id?: string;
          email?: string;
          displayName?: string;
        } | null;
      }
    | undefined;
}
