import { AlertIcon, CheckIcon } from "@/components/icons";
import type { FormState } from "@/lib/forms";

export function FormMessage({ state }: { state: FormState }) {
  if (!state.message) return null;
  const isError = state.status === "error";
  return (
    <p
      role={isError ? "alert" : "status"}
      className={`flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-medium ${
        isError ? "border-danger/30 bg-danger-soft text-danger" : "border-basil/30 bg-basil-soft text-basil"
      }`}
    >
      {isError ? <AlertIcon className="mt-px h-4 w-4 shrink-0" /> : <CheckIcon className="mt-px h-4 w-4 shrink-0" />}
      <span>{state.message}</span>
    </p>
  );
}
