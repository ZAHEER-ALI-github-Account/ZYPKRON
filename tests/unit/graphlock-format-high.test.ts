import { it } from "vitest";
import { checkFormatLengths } from "./helpers";
import { reusePbkdf2 } from "./reuse-pbkdf2";

reusePbkdf2();

it("restores random text of every length from 51 to 100 through the full format", () =>
  checkFormatLengths(51, 100));
