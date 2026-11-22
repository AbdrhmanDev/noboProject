import { NoboLoader } from "../../../components/NoboMark";

type PageLoaderProps = {
  label?: string;
};

// Whole-page loading (opening a page, preparing the company / branch / POS, checking access): the
// animated NOBO mark. Loading data inside a page uses LoadingState's skeleton instead.
export function PageLoader({ label = "Loading..." }: PageLoaderProps) {
  return (
    <div role="status" className="grid min-h-[60vh] place-items-center p-6 text-center">
      <div>
        <NoboLoader className="mx-auto h-auto w-44" label={label} />
        <p dir="auto" className="mt-3 text-sm font-semibold text-muted">{label}</p>
      </div>
    </div>
  );
}
