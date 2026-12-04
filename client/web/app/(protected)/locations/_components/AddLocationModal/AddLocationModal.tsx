"use client";

import { useEffect, useState } from "react";
import { Search, MapPin } from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";
import { Button, FieldStack, Input } from "@/components/ui";
import { PlaceSearchField } from "@/components/locations/PlaceSearchField";
import { describeApiError } from "@/lib/api/errorMessage";
import type { Prediction } from "@/hooks/usePlaceSearch";
import { useLocationModalState } from "../../_hooks/useLocationModalState";
import {
  overlay,
  modal,
  header,
  title,
  subtitle,
  selectedHint,
  fieldHelp,
  placeMessageSlot,
  errorSlot,
  errorBlock,
  footer,
} from "./AddLocationModal.css";

interface AddLocationModalProps {
  open: boolean;
  onClose: () => void;
  onAdd: (name: string, placeId: string, sessionToken?: string) => Promise<void>;
}

export function AddLocationModal({ open, onClose, onAdd }: AddLocationModalProps) {
  const [name, setName] = useState("");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Prediction | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { sessionToken, resetSignal } = useLocationModalState({ open });

  // Reset draft state on every (re)open. resetSignal increments on each open,
  // so the same modal re-mounted for a new add starts clean.
  useEffect(() => {
    if (!open) return;
    setName("");
    setQuery("");
    setSelected(null);
    setError(null);
    setSaving(false);
  }, [open, resetSignal]);

  const handleSelect = (p: Prediction | null) => {
    setSelected(p);
    if (p && !name) setName(p.mainText);
  };

  const handleSubmit = async () => {
    if (!selected) {
      setError("Pick a place from the search results.");
      return;
    }
    if (!name.trim()) {
      setError("Give this location a name.");
      return;
    }
    try {
      setSaving(true);
      setError(null);
      await onAdd(name.trim(), selected.placeId, sessionToken ?? undefined);
    } catch (err) {
      setError(describeApiError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className={overlay} />
        <Dialog.Content className={modal} aria-describedby={undefined}>
          <div className={header}>
            <Dialog.Title className={title}>Add location</Dialog.Title>
            <span className={subtitle}>
              Give it a friendly name like &ldquo;Home&rdquo; or &ldquo;Office&rdquo;
              and pick an address.
            </span>
          </div>

          <FieldStack size="sm" label="Name">
            <Input
              placeholder="e.g. Home, Office, Gym"
              value={name}
              maxLength={50}
              autoComplete="off"
              autoFocus
              onChange={(e) => setName(e.target.value)}
            />
            <span className={fieldHelp}>
              A short label you&apos;ll recognize when picking it on tasks and
              categories.
            </span>
          </FieldStack>

          <FieldStack size="sm" label="Address">
            <PlaceSearchField
              query={query}
              onQueryChange={setQuery}
              selected={selected}
              onSelect={handleSelect}
              sessionToken={sessionToken}
              icon={<Search size={13} strokeWidth={2.2} />}
              placeholder="Start typing an address…"
            />
            <div className={placeMessageSlot}>
              {selected && (
                <span className={selectedHint}>
                  <MapPin size={11} strokeWidth={2.2} />
                  Place selected
                </span>
              )}
            </div>
          </FieldStack>

          <div className={errorSlot}>
            {error && <div className={errorBlock}>{error}</div>}
          </div>

          <div className={footer}>
            <Button variant="glass" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button
              variant="glassInk"
              size="sm"
              onClick={handleSubmit}
              disabled={saving || !selected || !name.trim()}
            >
              {saving ? "Adding…" : "Add location"}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
