"use client";

import { Viewer } from "./Viewer";
import type { EditorProps } from "../types";
import type { PropsSeparateur } from "./schema";

export function Editor({ props, langue }: EditorProps<PropsSeparateur>) {
  return <Viewer props={props} langue={langue} blocId="" />;
}
