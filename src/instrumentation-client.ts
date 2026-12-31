import { config } from "zod";

// zod otherwise tries out `new Function` when it first parses an object, which
// the Content-Security-Policy blocks and reports. Next.js runs this file before
// it hydrates the page, so nothing parses earlier.
config({ jitless: true });
