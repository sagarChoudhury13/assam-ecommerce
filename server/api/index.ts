// Vercel Function entry: vercel.json rewrites every path to this
// handler, and Express (src/app.ts) performs the actual routing.
import app from "../src/app.ts";

export default app;
