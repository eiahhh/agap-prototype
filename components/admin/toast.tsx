"use client";

import Image from "next/image";
import { createPortal } from "react-dom";

// Confirmation shown at the top right after an account action (Figma "Invitation sent…" toast).
// Rendered into <body>: the cards' drop-shadow filters would otherwise pin a fixed element inside them.
export function Toast({ message, on_dismiss }: { message: string; on_dismiss: () => void }) {
    return createPortal(
        <div
            role="status"
            className="fixed right-6 top-[88px] z-50 flex max-w-[calc(100%-48px)] items-center gap-2.5 rounded-[10px] bg-agap-900 py-[13px] pl-4 pr-3 drop-shadow-[0_10px_17.5px_rgba(30,72,48,0.2)]"
        >
            <Image src="/register/icon_check_circle_white.svg" alt="" width={18} height={18} className="shrink-0" />
            <p className="min-w-0 text-[10px] font-bold leading-[15px] text-white">{message}</p>
            <button
                type="button"
                onClick={on_dismiss}
                className="ml-3 shrink-0 text-[9px] leading-[13.5px] text-agap-200 underline-offset-2 hover:underline"
            >
                Dismiss
            </button>
        </div>,
        document.body,
    );
}
