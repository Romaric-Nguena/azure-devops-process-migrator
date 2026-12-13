import { ILogger, LogLevel } from "../common/Interfaces";
import { SetLogger } from "../common/Logger";
import { redactSensitiveText } from "../common/Security";
import { writePrivateFile } from "./SecureFiles";

export class FileLogger implements ILogger {
    constructor(private readonly logFilename: string, private readonly maxLogLevel: LogLevel) {
        writePrivateFile(logFilename, "");
    }

    public logVerbose(message: string): void { this.log(message, LogLevel.verbose); }
    public logInfo(message: string): void { this.log(message, LogLevel.information); }
    public logWarning(message: string): void { this.log(message, LogLevel.warning); }
    public logError(message: string): void { this.log(message, LogLevel.error); }

    public logException(error: Error): void {
        if (error instanceof Error) {
            this.log(`Exception message: ${error.message}\nCall stack: ${error.stack || "unavailable"}`, LogLevel.verbose);
        }
        else {
            this.log(`Unknown exception: ${JSON.stringify(error)}`, LogLevel.verbose);
        }
    }

    private log(message: string, logLevel: LogLevel): void {
        const outputMessage = `[${LogLevel[logLevel].toUpperCase()}] [${new Date().toISOString()}] ${redactSensitiveText(message)}`;
        if (logLevel <= this.maxLogLevel) {
            console.log(outputMessage);
        }
        writePrivateFile(this.logFilename, `${outputMessage}\n`, true);
    }
}

export function InitializeFileLogger(logFilename: string, maxLogLevel: LogLevel): void {
    SetLogger(new FileLogger(logFilename, maxLogLevel));
}
