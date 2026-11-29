import { Stack } from "expo-router";
import { ActivityIndicator, Text } from "react-native";
import { Button } from "@/components/Button";
import { Screen } from "@/components/Screen";
import {
  SessionProvider,
  useServices,
  useSessionState,
} from "@/session/SessionProvider";
import { useTheme } from "@/theme/useTheme";

export default function RootLayout() {
  return (
    <SessionProvider>
      <RootNavigator />
    </SessionProvider>
  );
}

function RootNavigator() {
  const { status } = useSessionState();
  if (status === "restoring") {
    return (
      <Screen>
        <ActivityIndicator accessibilityLabel="Loading" />
      </Screen>
    );
  }
  if (status === "unavailable") return <UnavailableScreen />;

  const signedIn = status === "signedIn";
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="(signed-in)" />
      </Stack.Protected>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="sign-in" />
      </Stack.Protected>
    </Stack>
  );
}

/** Not a sign-out: the stored sign-in may be fine, only unconfirmed. */
function UnavailableScreen() {
  const { session } = useServices();
  const theme = useTheme();
  return (
    <Screen>
      <Text style={{ color: theme.ink }}>
        Could not reach the server. You are still signed in on this phone.
      </Text>
      <Button label="Try again" onPress={() => void session.restore()} />
      <Button
        label="Sign out"
        onPress={() => void session.signOut()}
        variant="quiet"
      />
    </Screen>
  );
}
