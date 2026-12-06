"use client";

import type { ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { Input } from "@/components/ui";
import { usePlaceSearch, type Prediction } from "@/hooks/usePlaceSearch";
import { usePredictionsList } from "../PredictionsList";
import {
  searchWrap,
  searchIcon,
  searchSpinner,
  textInput,
  spinning,
} from "./PlaceSearchField.css";

interface PlaceSearchFieldProps {
  query: string;
  onQueryChange: (query: string) => void;
  selected: Prediction | null;
  // Called with the picked suggestion, or null when typing moves the text
  // away from the picked suggestion's description.
  onSelect: (place: Prediction | null) => void;
  sessionToken: string | null;
  // Extra reason to hold the search quiet besides a picked suggestion, such
  // as the text still being the address the location already has.
  skipSearch?: boolean;
  icon: ReactNode;
  placeholder: string;
}

// The address box of the location modals: an input with a leading icon, a
// search spinner and the suggestion dropdown. The parent owns the text and the
// picked suggestion; this wires the debounced Places search to them.
export function PlaceSearchField({
  query,
  onQueryChange,
  selected,
  onSelect,
  sessionToken,
  skipSearch = false,
  icon,
  placeholder,
}: PlaceSearchFieldProps) {
  const { predictions, searching } = usePlaceSearch({
    query,
    sessionToken,
    skip: !!selected || skipSearch,
  });

  const predictionsList = usePredictionsList(
    selected ? [] : predictions,
    (place) => {
      onSelect(place);
      onQueryChange(place.description);
    },
  );

  return (
    <div className={searchWrap} ref={predictionsList.containerRef}>
      <span className={searchIcon}>{icon}</span>
      <Input
        className={textInput}
        placeholder={placeholder}
        value={query}
        autoComplete="off"
        onChange={(e) => {
          onQueryChange(e.target.value);
          if (selected && e.target.value !== selected.description) {
            onSelect(null);
          }
        }}
        onKeyDown={predictionsList.onInputKeyDown}
      />
      {searching && (
        <span className={`${searchSpinner} ${spinning}`}>
          <Loader2 size={14} strokeWidth={2.2} />
        </span>
      )}
      {predictionsList.node}
    </div>
  );
}
