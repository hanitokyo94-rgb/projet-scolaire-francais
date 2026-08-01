import React from "react";
export default function PageLoadingFallback() {
  return (
    <div
      className="flex items-center justify-center h-full w-full"
      style={{ minHeight: "60vh" }}
    >
      {" "}
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-500" />{" "}
    </div>
  );
}
