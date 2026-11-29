import { useState } from "react";
import { StyleSheet, Text } from "react-native";
import { Button } from "@/components/Button";
import { Field } from "@/components/Field";
import { describeSignInError } from "@/session/describeSignInError";
import { SessionChangedError, type SignInOutcome } from "@/session/session";
import { useServices } from "@/session/SessionProvider";
import { useTheme } from "@/theme/useTheme";

const VERIFICATION_SENT =
  "Your email address is not verified yet. We sent you a link; open it, then sign in here.";

export function SignInForm() {
  const { session } = useServices();
  const theme = useTheme();
  const [email, setEmail] = useState("");
  // Kept through the code step because the API checks it again there.
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"password" | "code">("password");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function submit(call: () => Promise<SignInOutcome>) {
    setBusy(true);
    setMessage(null);
    try {
      const outcome = await call();
      if (outcome === "two-factor-required") setStep("code");
      if (outcome === "verification-sent") {
        backToPassword();
        setMessage(VERIFICATION_SENT);
      }
    } catch (error) {
      if (!(error instanceof SessionChangedError)) {
        setMessage(describeSignInError(error, step));
      }
    } finally {
      setBusy(false);
    }
  }

  function backToPassword() {
    setStep("password");
    setPassword("");
    setCode("");
    setMessage(null);
  }

  return (
    <>
      <Text
        accessibilityRole="header"
        style={[styles.title, { color: theme.ink }]}
      >
        Circadium
      </Text>
      {step === "password" ? (
        <>
          <Field
            autoCapitalize="none"
            autoComplete="username"
            autoCorrect={false}
            editable={!busy}
            keyboardType="email-address"
            label="Email"
            onChangeText={setEmail}
            textContentType="username"
            value={email}
          />
          <Field
            autoCapitalize="none"
            autoComplete="current-password"
            autoCorrect={false}
            editable={!busy}
            label="Password"
            onChangeText={setPassword}
            secureTextEntry
            textContentType="password"
            value={password}
          />
          <Button
            disabled={busy || !email.trim() || !password}
            label="Sign in"
            onPress={() =>
              void submit(() =>
                session.signIn({ email: email.trim(), password }),
              )
            }
          />
        </>
      ) : (
        <>
          <Text style={{ color: theme.inkSoft }}>
            We emailed you a six-digit code.
          </Text>
          <Field
            autoComplete="one-time-code"
            editable={!busy}
            keyboardType="number-pad"
            label="Code"
            maxLength={6}
            onChangeText={setCode}
            textContentType="oneTimeCode"
            value={code}
          />
          <Button
            disabled={busy || !/^[0-9]{6}$/.test(code)}
            label="Continue"
            onPress={() =>
              void submit(() =>
                session.verifyTwoFactorCode({
                  email: email.trim(),
                  password,
                  code,
                }),
              )
            }
          />
          <Button
            disabled={busy}
            label="Back"
            onPress={backToPassword}
            variant="quiet"
          />
        </>
      )}
      {message !== null && (
        <Text accessibilityRole="alert" style={{ color: theme.ink }}>
          {message}
        </Text>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 32, fontWeight: "700" },
});
