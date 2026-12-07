components/auth/AuthCard.tsx -> components/auth/AuthCard/AuthCard.tsx
components/auth/Social.tsx -> components/auth/Social/Social.tsx
components/auth/LoginButton.tsx -> components/auth/LoginButton/LoginButton.tsx
components/auth/LoginForm.tsx -> components/auth/LoginForm/LoginForm.tsx
components/auth/RegisterForm.tsx -> components/auth/RegisterForm/RegisterForm.tsx
components/auth/ResetForm.tsx -> components/auth/ResetForm/ResetForm.tsx
components/auth/NewPasswordForm.tsx -> components/auth/NewPasswordForm/NewPasswordForm.tsx
components/auth/NewVerificationForm.tsx -> components/auth/NewVerificationForm/NewVerificationForm.tsx
components/auth/ConfirmDeletionForm.tsx -> components/auth/ConfirmDeletionForm/ConfirmDeletionForm.tsx
components/auth/OAuthComplete.tsx -> components/auth/OAuthComplete/OAuthComplete.tsx
components/auth/OAuthConfirm.tsx -> components/auth/OAuthConfirm/OAuthConfirm.tsx
components/auth/AuthCard.css.ts -> components/auth/AuthCard/AuthCard.css.ts
components/calendar/timeGrid/TimeGridShell.tsx -> components/calendar/TimeGridShell/TimeGridShell.tsx
components/calendar/timeGrid/timeGrid.css.ts -> components/calendar/TimeGridShell/TimeGridShell.css.ts
components/calendar/timeGrid/useDragInteraction.ts -> components/calendar/TimeGridShell/_hooks/useDragInteraction.ts
components/calendar/timeGrid/timeGridGeometry.ts -> components/calendar/TimeGridShell/_utils/timeGridGeometry.ts
components/events/PopoverColorPicker/ (whole folder: PopoverColorPicker.tsx, .css.ts, index.ts) -> components/events/popover/PopoverColorPicker/
components/events/PopoverLocationPicker/ (whole folder: PopoverLocationPicker.tsx, .css.ts, locationComboboxOptions.tsx, index.ts) -> components/events/popover/PopoverLocationPicker/

New index.ts:
components/draft/DiffStatusBadge/index.ts
components/draft/HabitsView/index.ts
components/engine/EngineMessageCard/index.ts
components/calendar/TimeGridShell/index.ts
components/auth/<Name>/index.ts for all 11 auth components

Notes:
- components/auth/LoginButton has no importers; moved, not deleted.
