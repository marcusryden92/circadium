import { useRef, type ReactNode } from "react";
import clsx from "clsx";
import * as Dialog from "@radix-ui/react-dialog";
import { format } from "date-fns";
import { Button, BottomSheet } from "@/components/ui";
import { useIsMobile } from "@/hooks/useIsMobile";
import {
  overlay,
  modal,
  modalTitle,
} from "@/components/ui/ConfirmModal/ConfirmModal.css";
import { catchUpPosition } from "../../_data/buildCatchUpQueue";
import { uncompletedAgeLabel } from "../../_data/uncompletedLabels";
import type { UncompletedItem } from "../../_data/types";
import {
  panel,
  header,
  headerMeta,
  counter,
  closeButton,
  card,
  cardTitle,
  cardMeta,
  actions,
  doneButton,
  finished,
} from "./CatchUpOverlay.css";

type Props = {
  // Row ids fixed when the overlay opened; null while it is closed.
  queue: string[] | null;
  older: UncompletedItem[];
  onDone: (item: UncompletedItem) => void;
  onNotYet: (item: UncompletedItem) => void;
  onDrop: (item: UncompletedItem) => void;
  onClose: () => void;
};

const TITLE = "Catch up";

function CatchUpBody({
  queue,
  older,
  onDone,
  onNotYet,
  onDrop,
  onClose,
  heading,
}: Omit<Props, "queue"> & { queue: string[]; heading?: ReactNode }) {
  const { current, index, total } = catchUpPosition(queue, older);
  // The answer removes the row on the next render; a second tap before then
  // must not answer the same card twice.
  const answeredId = useRef<string | null>(null);

  const answer = (action: (item: UncompletedItem) => void) => {
    if (!current || answeredId.current === current.id) return;
    answeredId.current = current.id;
    action(current);
  };

  return (
    <>
      <div className={header}>
        {heading}
        <div className={headerMeta}>
          <span className={counter}>
            {current ? `${index} of ${total}` : `${total} of ${total}`}
          </span>
          <button type="button" className={closeButton} onClick={onClose}>
            {current ? "Close" : "Finish"}
          </button>
        </div>
      </div>

      {current ? (
        <>
          <div className={card}>
            <h3 className={cardTitle}>{current.title}</h3>
            {current.goalTitle && (
              <p className={cardMeta}>Part of {current.goalTitle}</p>
            )}
            <p className={cardMeta}>
              Scheduled {format(current.scheduledStart, "EEE, MMM d, h:mm a")} (
              {uncompletedAgeLabel(current.daysAgo)})
            </p>
          </div>
          <div className={actions}>
            <Button
              size="md"
              className={doneButton}
              onClick={() => answer(onDone)}
            >
              Done
            </Button>
            <Button variant="glass" size="md" onClick={() => answer(onNotYet)}>
              Not yet
            </Button>
            <Button variant="glass" size="md" onClick={() => answer(onDrop)}>
              Drop
            </Button>
          </div>
        </>
      ) : (
        <p className={finished}>Nothing older is waiting for an answer.</p>
      )}
    </>
  );
}

export function CatchUpOverlay(props: Props) {
  const { queue, onClose } = props;
  const isMobile = useIsMobile();
  const open = queue !== null;

  if (isMobile) {
    return (
      <BottomSheet
        open={open}
        onOpenChange={(next) => {
          if (!next) onClose();
        }}
        title={TITLE}
      >
        {queue && <CatchUpBody {...props} queue={queue} />}
      </BottomSheet>
    );
  }

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className={overlay} />
        <Dialog.Content
          className={clsx(modal, panel)}
          aria-describedby={undefined}
        >
          {queue && (
            <CatchUpBody
              {...props}
              queue={queue}
              heading={
                <Dialog.Title className={modalTitle}>{TITLE}</Dialog.Title>
              }
            />
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
