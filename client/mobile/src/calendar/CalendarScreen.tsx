import { ActivityIndicator, Text } from "react-native";
import { CalendarView } from "@/calendar/CalendarView";
import {
  CalendarDataProvider,
  useCalendarLoad,
} from "@/calendar/useCalendarSource";
import { Button } from "@/components/Button";
import { Screen } from "@/components/Screen";
import { useServices } from "@/session/SessionProvider";
import { useTheme } from "@/theme/useTheme";

export function CalendarScreen() {
  return (
    <CalendarDataProvider>
      <LoadedCalendar />
    </CalendarDataProvider>
  );
}

function LoadedCalendar() {
  const { session } = useServices();
  const theme = useTheme();
  const { ready, loading, failed, refetch } = useCalendarLoad();
  if (ready) return <CalendarView />;

  return (
    <Screen>
      {failed && (
        <>
          <Text accessibilityRole="alert" style={{ color: theme.ink }}>
            Could not load the calendar.
          </Text>
          <Button disabled={loading} label="Try again" onPress={refetch} />
        </>
      )}
      {loading && <ActivityIndicator accessibilityLabel="Loading" />}
      <Button
        label="Sign out"
        onPress={() => void session.signOut()}
        variant="quiet"
      />
    </Screen>
  );
}
