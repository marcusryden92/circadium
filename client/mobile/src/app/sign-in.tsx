import { DeviceChecks } from "@/components/DeviceChecks";
import { Screen } from "@/components/Screen";
import { SignInForm } from "@/components/SignInForm";

export default function SignInScreen() {
  return (
    <Screen>
      <SignInForm />
      {__DEV__ && <DeviceChecks />}
    </Screen>
  );
}
