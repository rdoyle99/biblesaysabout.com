"use client";

import { useState } from "react";

function track(event) {
  try {
    window.pulseGoal?.(event);
  } catch {}
}
export function Jump({ states }) {
  return (
    <label className="block font-medium">
      Find your state
      <select
        defaultValue=""
        className="mt-2 block w-full rounded-lg border bg-card p-3"
        onChange={(e) => {
          if (!e.target.value) return;
          location.hash = e.target.value;
          e.target.value = "";
          track("baby_names_state");
        }}
      >
        <option value="">Choose a state</option>
        {states.map(([state, id]) => (
          <option key={id} value={id}>
            {state}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Copy({ text }) {
  const [status, set] = useState("");
  return (
    <div className="text-sm">
      <button
        type="button"
        className="font-medium underline underline-offset-4 py-2 text-primary"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            set("Copied");
            track("baby_names_copy");
          } catch {
            set("Select the text to copy");
          }
        }}
      >
        Copy finding and source
      </button>
      <span role="status" className="ml-2">
        {status}
      </span>
      {status.startsWith("Select") && (
        <p className="select-all break-words">{text}</p>
      )}
    </div>
  );
}
