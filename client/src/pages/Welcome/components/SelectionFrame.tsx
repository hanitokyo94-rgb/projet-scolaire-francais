import { O } from "../constants"; /** A clean ProBot-style selection box: thin outline + corner squares, with an * optional interactive resize handle (bottom-right) when onResizeDown is given. */
export function SelectionFrame({
  rounded = false,
  onResizeDown,
  onResizeUp,
}: {
  rounded?: boolean;
  onResizeDown?: (e: React.PointerEvent) => void;
  onResizeUp?: (e: React.PointerEvent) => void;
}) {
  const corner = "absolute w-2 h-2 bg-white border z-30";
  return (
    <div
      className="absolute pointer-events-none"
      style={{
        inset: -6,
        border: `1.5px solid ${O}`,
        borderRadius: rounded ? "50%" : 6,
      }}
    >
      {" "}
      <span
        className={corner}
        style={{ top: -4, left: -4, borderColor: O }}
      />{" "}
      <span className={corner} style={{ top: -4, right: -4, borderColor: O }} />{" "}
      <span
        className={corner}
        style={{ bottom: -4, left: -4, borderColor: O }}
      />{" "}
      {onResizeDown ? (
        <span
          className="absolute w-3.5 h-3.5 rounded-sm bg-white border-2 cursor-se-resize pointer-events-auto z-40 touch-none"
          style={{ bottom: -7, right: -7, borderColor: O }}
          onPointerDown={onResizeDown}
          onPointerUp={onResizeUp}
        />
      ) : (
        <span
          className={corner}
          style={{ bottom: -4, right: -4, borderColor: O }}
        />
      )}{" "}
    </div>
  );
}
