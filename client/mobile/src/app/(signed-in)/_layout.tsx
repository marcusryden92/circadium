import { Stack } from "expo-router";
import { useSessionState } from "@/session/SessionProvider";

export default function SignedInLayout() {
  const state = useSessionState();
  if (state.status !== "signedIn") return null;
  // Keyed so that nothing on these screens outlives the account it belongs to.
  return (
    <Stack key={state.generation} screenOptions={{ headerShown: false }} />
  );
}
