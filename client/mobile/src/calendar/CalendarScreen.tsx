import { ActivityIndicator, Text } from "react-native";
import { useCalendarBootstrap } from "@/calendar/useCalendarBootstrap";
import { Button } from "@/components/Button";
import { DeviceChecks } from "@/components/DeviceChecks";
import { Screen } from "@/components/Screen";
import { useServices } from "@/session/SessionProvider";
import { useTheme } from "@/theme/useTheme";

export function CalendarScreen() {
  const { session } = useServices();
  const theme = useTheme();
  const { data, loading, failed, refetch } = useCalendarBootstrap();

  return (
    <Screen>
      {data && (
        <Text style={{ color: theme.ink }}>
          {`Signed in. ${data.calendar.length} events, ${data.template.length} templates, data version ${data.dataVersion}.`}
        </Text>
      )}
      {failed && (
        <Text accessibilityRole="alert" style={{ color: theme.ink }}>
          Could not load the calendar.
        </Text>
      )}
      {loading && <ActivityIndicator accessibilityLabel="Loading" />}
      <Button disabled={loading} label="Reload" onPress={refetch} />
      <Button
        label="Sign out"
        onPress={() => void session.signOut()}
        variant="quiet"
      />
      {__DEV__ && <DeviceChecks />}
    </Screen>
  );
}
