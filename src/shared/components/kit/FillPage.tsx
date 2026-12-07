import "./kit.css";
import type { HTMLAttributes } from "react";

// For pages rendered with <AppLayout fill>: from 1024px up the page is as tall as the window and does not
// scroll. FillPage is a column that passes the height down (nest them freely); FillBody is the one part that
// takes what is left and scrolls -- e.g. the list under a fixed page header and control panel. Give a ListView
// inside it the `fill` prop and its column headers stay in view. Below 1024px both are plain blocks.
export function FillPage({ className = "", ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div {...rest} className={`kit-fill ${className}`} />;
}

export function FillBody({ className = "", ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div {...rest} className={`kit-fill-body ${className}`} />;
}
