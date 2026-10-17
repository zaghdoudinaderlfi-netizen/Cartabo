import type { ViewerProps } from "../types";
import type { PropsSeparateur } from "./schema";

export function Viewer(_: ViewerProps<PropsSeparateur>) {
  return <hr className="my-2 border-t-2 border-dashed border-space-border" />;
}
