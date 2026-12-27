import { defineSandbox } from "eve/sandbox";
import { JustBashSandbox } from "eve/sandbox/just-bash";

// The root agent has defaultTools: false and runs no shell or file tools.
// Selecting JustBashSandbox explicitly avoids DefaultSandbox failing to prepare on builds without Docker or Vercel.
export const environment = JustBashSandbox.environment({ autoInstall: false });
export default defineSandbox(() => environment.open());
