"use client";

import { useEffect, useRef, type ReactNode } from "react";

// A centered dialog over a dimmed, blurred page (Figma "Form" / "Confirm" overlays).
// Uses <dialog>, so focus is trapped, Escape closes it, and the page behind is inert.
export function Modal({
    is_open,
    on_close,
    labelled_by,
    children,
}: {
    is_open: boolean;
    on_close: () => void;
    labelled_by: string;
    children: ReactNode;
}) {
    const dialog = useRef<HTMLDialogElement>(null);

    useEffect(() => {
        const element = dialog.current;
        if (!element) return;
        if (is_open && !element.open) element.showModal();
        if (!is_open && element.open) element.close();
    }, [is_open]);

    return (
        <dialog
            ref={dialog}
            aria-labelledby={labelled_by}
            onClose={on_close}
            onClick={(event) => {
                // A click on the backdrop lands on the <dialog> itself.
                if (event.target === event.currentTarget) on_close();
            }}
            className="m-auto w-[calc(100%-40px)] max-w-[430px] rounded-[15px] bg-white p-7 text-left drop-shadow-[0_25px_40px_rgba(0,0,0,0.2)] backdrop:bg-[rgba(14,39,25,0.48)] backdrop:backdrop-blur-[4px]"
        >
            {is_open && children}
        </dialog>
    );
}
