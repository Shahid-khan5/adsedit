import { defineSandbox } from "eve/sandbox";
import { JustBashSandbox } from "eve/sandbox/just-bash";

// eve keeps the pictures that tools show the model in a sandbox. This one is only a folder in memory and on disk.
// The designer has no shell or file tools, so nothing can run in it. Python runs in Google's sandbox, see run_python.
export const environment = JustBashSandbox.environment({ autoInstall: false });
export default defineSandbox(() => environment.open());
