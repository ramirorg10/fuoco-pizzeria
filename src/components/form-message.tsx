import type { FormState } from "@/lib/forms";

export function FormMessage({ state }: { state: FormState }) {
  if (!state.message) return null;
  const isError = state.status === "error";
  return (
    <p
      role={isError ? "alert" : "status"}
      className={`rounded-lg border px-3 py-2 text-sm ${
        isError ? "border-danger/40 text-danger" : "border-success/40 text-success"
      }`}
    >
      {state.message}
    </p>
  );
}
