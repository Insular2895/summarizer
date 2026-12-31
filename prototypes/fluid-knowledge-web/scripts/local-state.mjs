import path from "node:path";
import { fileURLToPath } from "node:url";

const repoDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");

export const localStateRoot = process.env.TRANSCRIPT_WEB_STATE_DIR
  ? path.resolve(process.env.TRANSCRIPT_WEB_STATE_DIR)
  : path.join(repoDir, "cache");
