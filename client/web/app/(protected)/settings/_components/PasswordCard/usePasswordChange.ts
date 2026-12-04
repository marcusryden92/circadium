"use client";

import { useState } from "react";
import { PasswordChangeSchema } from "@/schemas";
import { changePassword } from "@/lib/api/auth";
import { useServerAction } from "@/hooks/useServerAction";

const CHANGED = "Password changed. Other browsers and devices were signed out.";

async function submitPasswordChange(values: {
  currentPassword: string;
  newPassword: string;
}): Promise<string> {
  await changePassword(values);
  return CHANGED;
}

export function usePasswordChange() {
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const { runReporting, status, isPending, setError, clear } =
    useServerAction(submitPasswordChange);

  const filled =
    password.length > 0 &&
    newPassword.length > 0 &&
    confirmNewPassword.length > 0;

  const reset = () => {
    setPassword("");
    setNewPassword("");
    setConfirmNewPassword("");
  };

  const submit = async () => {
    clear();
    const parsed = PasswordChangeSchema.safeParse({
      currentPassword: password,
      newPassword,
      confirmNewPassword,
    });
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      setError(
        issue?.path[0] === "newPassword"
          ? `New password: ${issue.message}`
          : (issue?.message ?? "Check the passwords and try again."),
      );
      return;
    }
    const changed = await runReporting({
      currentPassword: parsed.data.currentPassword,
      newPassword: parsed.data.newPassword,
    });
    if (changed) reset();
  };

  return {
    values: { password, newPassword, confirmNewPassword },
    setters: {
      setPassword,
      setNewPassword,
      setConfirmNewPassword,
    },
    status,
    isPending,
    filled,
    submit,
    reset,
  };
}
