import { randomBytes, scrypt as scryptCallback } from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCallback);
if (!process.stdin.isTTY || typeof process.stdin.setRawMode !== "function") {
  console.error("Run directly in an interactive terminal. Password arguments and piped input are not accepted.");
  process.exit(1);
}

process.stdout.write("Administrator password (hidden): ");
process.stdin.setRawMode(true);
process.stdin.resume();
let password = "";
process.stdin.on("data", async (chunk: Buffer) => {
  for (const char of chunk.toString("utf8")) {
    if (char === "\u0003") process.exit(130);
    if (char === "\r" || char === "\n") {
      process.stdin.setRawMode(false);
      process.stdin.pause();
      process.stdout.write("\n");
      if (password.length < 12 || password.length > 1024) {
        password = "";
        console.error("Use a password between 12 and 1024 characters.");
        process.exit(1);
      }
      const salt = randomBytes(16);
      const derived = (await scrypt(password, salt, 64)) as Buffer;
      password = "";
      console.log(`scrypt$${salt.toString("base64url")}$${derived.toString("base64url")}`);
      process.exit(0);
    }
    if (char === "\u007f" || char === "\b") password = password.slice(0, -1);
    else if (char >= " ") password += char;
  }
});
