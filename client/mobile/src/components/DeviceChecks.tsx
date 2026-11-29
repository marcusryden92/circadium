import { ApiError } from "@circadium/shared/api/apiError";
import { borderWidth, radii, space } from "@circadium/shared/theme/tokens";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useServices } from "@/session/SessionProvider";
import { useTheme } from "@/theme/useTheme";

/** The half hours around both kinds of DST switch, and their hour in Stockholm. */
const DST_INSTANTS = [
  { at: "2026-10-25T00:30Z", stockholm: 2 },
  { at: "2026-10-25T01:30Z", stockholm: 2 },
  { at: "2027-03-28T00:30Z", stockholm: 1 },
  { at: "2027-03-28T01:30Z", stockholm: 3 },
];

/** What only a device can answer: its route to the API, and Hermes' zone data. */
export function DeviceChecks() {
  const { apiUrl, send } = useServices();
  const theme = useTheme();
  const [health, setHealth] = useState("checking");

  useEffect(() => {
    const abort = new AbortController();
    send<{ status?: string }>("/actuator/health", { signal: abort.signal })
      .then((body) => body?.status ?? "no status")
      .catch((error: unknown) => {
        if (!(error instanceof ApiError)) return "failed";
        return error.status === 0 ? "unreachable" : `HTTP ${error.status}`;
      })
      .then((status) => {
        if (!abort.signal.aborted) setHealth(status);
      });
    return () => abort.abort();
  }, [send]);

  const color = { color: theme.inkSoft };
  return (
    <View style={[styles.box, { borderColor: theme.rule }]}>
      <Text style={color}>{`API: ${apiUrl}`}</Text>
      <Text style={color}>{`Health: ${health}`}</Text>
      {DST_INSTANTS.map(({ at, stockholm }) => {
        const hour = new Date(at).getHours();
        return (
          <Text key={at} style={color}>
            {`${at}: local ${hour}, Stockholm ${stockholm} (${hour === stockholm ? "ok" : "differs"})`}
          </Text>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    borderRadius: radii.sm,
    borderWidth: borderWidth.hairline,
    gap: space["1"],
    padding: space["3"],
  },
});
