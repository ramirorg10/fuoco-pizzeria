import { StatusIcon, StatusScreen } from "@/components/brand/status-screen";
import { LockIcon } from "@/components/icons";

/** Pantalla para un QR inexistente, desactivado o regenerado. */
export function InvalidTable({ title, text }: { title: string; text: string }) {
  return (
    <StatusScreen
      role="alert"
      title={title}
      className="flex-1 items-center px-4 py-16"
      visual={
        <StatusIcon>
          <LockIcon className="h-7 w-7" />
        </StatusIcon>
      }
    >
      <p>{text}</p>
    </StatusScreen>
  );
}
