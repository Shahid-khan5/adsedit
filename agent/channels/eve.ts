import { eveChannel } from "eve/channels/eve";
import { visitorAuth } from "../lib/visitor.ts";

export default eveChannel({ auth: visitorAuth });
