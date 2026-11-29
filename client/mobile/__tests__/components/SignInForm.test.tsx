import { ApiError } from "@circadium/shared/api/apiError";
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { SignInForm } from "@/components/SignInForm";
import type { Services } from "@/session/services";
import { SessionProvider } from "@/session/SessionProvider";
import type { SignInOutcome } from "@/session/session";

type Outcome = Promise<SignInOutcome>;

async function renderForm() {
  const signIn = jest.fn<Outcome, [object]>();
  const verifyTwoFactorCode = jest.fn<Outcome, [object]>();
  const services = {
    session: {
      restore: () => Promise.resolve(),
      signIn,
      verifyTwoFactorCode,
    },
  } as unknown as Services;
  await render(
    <SessionProvider services={services}>
      <SignInForm />
    </SessionProvider>,
  );
  return { signIn, verifyTwoFactorCode };
}

async function submitPassword() {
  await fireEvent.changeText(screen.getByLabelText("Email"), " a@b.c ");
  await fireEvent.changeText(screen.getByLabelText("Password"), "pw");
  await fireEvent.press(screen.getByRole("button", { name: "Sign in" }));
}

async function submitCode() {
  await fireEvent.changeText(await screen.findByLabelText("Code"), "123456");
  await fireEvent.press(screen.getByRole("button", { name: "Continue" }));
}

function apiError(status: number, retryAfterSeconds?: number) {
  return new ApiError({ status, message: "raw", retryAfterSeconds });
}

it("signs in with the trimmed email", async () => {
  const { signIn } = await renderForm();
  signIn.mockResolvedValue("signed-in");
  await submitPassword();
  expect(signIn).toHaveBeenCalledWith({ email: "a@b.c", password: "pw" });
  expect(screen.queryByRole("alert")).toBeNull();
});

it("hints the fields for autofill and hides the password", async () => {
  await renderForm();
  expect(screen.getByLabelText("Email").props).toMatchObject({
    textContentType: "username",
  });
  expect(screen.getByLabelText("Password").props).toMatchObject({
    textContentType: "password",
    secureTextEntry: true,
  });
});

it("asks for the code and sends the password with it", async () => {
  const { signIn, verifyTwoFactorCode } = await renderForm();
  signIn.mockResolvedValue("two-factor-required");
  verifyTwoFactorCode.mockResolvedValue("signed-in");
  await submitPassword();
  expect(
    (await screen.findByLabelText("Code")).props.textContentType,
  ).toBe("oneTimeCode");
  await submitCode();
  expect(verifyTwoFactorCode).toHaveBeenCalledWith({
    email: "a@b.c",
    password: "pw",
    code: "123456",
  });
});

it("forgets the password on the way back from the code", async () => {
  const { signIn } = await renderForm();
  signIn.mockResolvedValue("two-factor-required");
  await submitPassword();
  await screen.findByLabelText("Code");
  await fireEvent.press(screen.getByRole("button", { name: "Back" }));
  expect(screen.getByLabelText("Password").props.value).toBe("");
  expect(screen.getByLabelText("Email").props.value).toBe(" a@b.c ");
});

it("says that the email still needs verifying", async () => {
  const { signIn } = await renderForm();
  signIn.mockResolvedValue("verification-sent");
  await submitPassword();
  await screen.findByText(/not verified yet/);
  expect(screen.getByLabelText("Password").props.value).toBe("");
});

it.each([
  [401, undefined, "Wrong email or password."],
  [429, 60, "Too many attempts. Try again in 1 minute."],
  [429, 1, "Too many attempts. Try again in 1 second."],
  [429, undefined, "Too many attempts. Try again later."],
  [0, undefined, /^Could not reach the server/],
  [503, undefined, /^Something went wrong on our side/],
  [400, undefined, /not accepted/],
])("explains a %s", async (status, retryAfter, message) => {
  const { signIn } = await renderForm();
  signIn.mockRejectedValue(apiError(status, retryAfter));
  await submitPassword();
  await screen.findByText(message);
  expect(signIn).toHaveBeenCalledTimes(1);
});

it("explains a refused code", async () => {
  const { signIn, verifyTwoFactorCode } = await renderForm();
  signIn.mockResolvedValue("two-factor-required");
  verifyTwoFactorCode.mockRejectedValue(apiError(401));
  await submitPassword();
  await submitCode();
  await screen.findByText("That code is wrong or has expired.");
});

it("cannot be submitted twice while waiting", async () => {
  const { signIn } = await renderForm();
  signIn.mockReturnValue(new Promise(() => undefined));
  await submitPassword();
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Sign in" })).toBeDisabled(),
  );
  await fireEvent.press(screen.getByRole("button", { name: "Sign in" }));
  expect(signIn).toHaveBeenCalledTimes(1);
});
