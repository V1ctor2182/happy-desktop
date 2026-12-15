import { useLayoutEffect, useRef, useState } from "react";
import { Menu, type MenuItem } from "./Menu";

export interface ContextMenuPlacement {
    /** Viewport coordinates of the gesture that opened the menu. */
    readonly x: number;
    readonly y: number;
}

export interface ContextMenuProps {
    readonly items: readonly MenuItem[];
    readonly placement: ContextMenuPlacement;
    readonly onSelect: (actionId: string) => void;
    readonly onDismiss: () => void;
    readonly width?: number;
}

/** Kept clear of the viewport edge so a clamped menu never sits flush. */
const EDGE_INSET = 8;

/**
 * ContextMenu — one Menu positioned at a pointer, clamped into the viewport and
 * dismissed the three ways a reader expects: a press outside it, Escape, or the
 * window changing size under it.
 *
 * The opener owns what the menu says and what its choices do; this owns only
 * where the popover lands and when it goes away. Placement is measured after
 * the rows are drawn because the height of the card is what decides whether
 * opening near the bottom of the window would run the menu off the screen.
 */
export function ContextMenu(props: ContextMenuProps) {
    const root = useRef<HTMLDivElement>(null);
    const [placement, placementSet] = useState(props.placement);
    // eslint-disable-next-line happy-react/no-layout-effect -- the popover must measure its drawn height before clamping to the viewport, and the dismissal listeners are global and need imperative cleanup
    useLayoutEffect(() => {
        const bounds = root.current?.getBoundingClientRect();
        if (bounds) {
            const x = Math.max(
                EDGE_INSET,
                Math.min(placement.x, window.innerWidth - bounds.width - EDGE_INSET),
            );
            const y = Math.max(
                EDGE_INSET,
                Math.min(placement.y, window.innerHeight - bounds.height - EDGE_INSET),
            );
            if (x !== placement.x || y !== placement.y) {
                placementSet({ x, y });
                return;
            }
        }
        const close = (event: Event) => {
            if (!root.current?.contains(event.target as Node)) props.onDismiss();
        };
        const closeOnEscape = (event: KeyboardEvent) => {
            if (event.key === "Escape") props.onDismiss();
        };
        const dismiss = () => props.onDismiss();
        document.addEventListener("pointerdown", close);
        document.addEventListener("keydown", closeOnEscape);
        window.addEventListener("resize", dismiss);
        return () => {
            document.removeEventListener("pointerdown", close);
            document.removeEventListener("keydown", closeOnEscape);
            window.removeEventListener("resize", dismiss);
        };
    }, [placement, props]);
    return (
        <div
            className="happy-context-menu"
            data-happy-desktop-ui="context-menu"
            ref={root}
            style={{ left: placement.x, top: placement.y }}
        >
            <Menu items={[...props.items]} onSelect={props.onSelect} width={props.width ?? 216} />
        </div>
    );
}
