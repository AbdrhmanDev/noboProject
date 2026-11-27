import { NoboLoader } from "../../../components/NoboMark";

export function AuthBootState() {
  return (
    <div className="grid min-h-screen place-items-center bg-canvas p-6 text-center">
      <div>
        <NoboLoader className="mx-auto h-auto w-56" label="Restoring session..." />
        <p dir="auto" className="mt-3 text-sm font-semibold text-muted">Restoring session...</p>
      </div>
    </div>
  );
}
