import "./skeleton.css";

type LoadingStateProps = {
  label?: string;
  rows?: number;
};

const LINE_WIDTHS = [["w-3/4", "w-1/2"], ["w-2/3", "w-2/5"], ["w-4/5", "w-1/3"]];

// Data loading inside a page: grey placeholders in the shape of a list that shimmer until the data
// arrives. The label is kept for screen readers. Whole-page loading uses PageLoader instead.
export function LoadingState({ label = "Loading...", rows = 3 }: LoadingStateProps) {
  return (
    <div role="status" aria-busy="true" className="rounded-xl border border-line bg-surface p-4">
      <span className="sr-only">{label}</span>
      <div aria-hidden="true">
        <div className="nobo-skeleton h-4 w-1/3 rounded-md" />
        {Array.from({ length: rows }, (_, index) => {
          const [first, second] = LINE_WIDTHS[index % LINE_WIDTHS.length];
          return (
            <div key={index} className="mt-4 flex items-center gap-3">
              <div className="nobo-skeleton h-10 w-10 shrink-0 rounded-full" />
              <div className="min-w-0 flex-1 space-y-2">
                <div className={`nobo-skeleton h-3 rounded-md ${first}`} />
                <div className={`nobo-skeleton h-3 rounded-md ${second}`} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
