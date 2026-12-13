import { closeSync, constants, fchmodSync, fstatSync, ftruncateSync, lstatSync, mkdirSync, openSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { KnownError } from "../common/Errors";

/** Owner-only output files; refuse symlink/shared-file targets instead of following them. */
export function writePrivateFile(filename: string, content: string, append = false): void {
    mkdirSync(dirname(filename), { recursive: true, mode: 0o700 });
    try {
        const existing = lstatSync(filename);
        if (existing.isSymbolicLink() || !existing.isFile() || existing.nlink > 1)
            throw new KnownError("Refusing to write a symbolic-link or shared output file.");
    } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
    const flags = constants.O_WRONLY | (append ? constants.O_APPEND : constants.O_CREAT)
        | (constants.O_NOFOLLOW || 0);
    const descriptor = openSync(filename, flags, 0o600);
    try {
        const opened = fstatSync(descriptor);
        if (!opened.isFile() || opened.nlink > 1)
            throw new KnownError("Refusing to write a shared output file.");
        if (process.platform !== "win32") fchmodSync(descriptor, 0o600);
        if (!append) ftruncateSync(descriptor, 0);
        writeFileSync(descriptor, content, { encoding: "utf-8" });
    } finally { closeSync(descriptor); }
}
