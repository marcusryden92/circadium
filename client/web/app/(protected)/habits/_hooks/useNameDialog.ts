import { useCallback, useState, type KeyboardEvent } from "react";

// The name field plumbing the habit dialogs share: a trimmed, non-empty name
// that cannot be submitted twice while the request is in flight. A failed
// submit stays open so the user can retry.
export function useNameDialog() {
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);

  const canSubmit = name.trim().length > 0 && !saving;

  const reset = useCallback((initialName: string) => {
    setName(initialName);
    setSaving(false);
  }, []);

  const submit = async (run: (trimmedName: string) => Promise<void>) => {
    const trimmed = name.trim();
    if (!trimmed || saving) return;
    setSaving(true);
    try {
      await run(trimmed);
    } catch {
      setSaving(false);
    }
  };

  const onNameKeyDown =
    (onSubmit: () => void) => (e: KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Enter" && canSubmit) {
        e.preventDefault();
        onSubmit();
      }
    };

  return { name, setName, canSubmit, reset, submit, onNameKeyDown };
}
