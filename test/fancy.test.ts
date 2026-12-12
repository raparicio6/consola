import { describe, test, expect, vi } from "vitest";
import { LogTypes, type LogObject, type LogType } from "../src";
import { FancyReporter } from "../src/reporters/fancy";

// Color support is decided when src/utils/color.ts loads, so force it before the imports run
vi.hoisted(() => {
  delete process.env.NO_COLOR;
  process.env.FORCE_COLOR = "1";
});

const wrap = (code: number) => (text: string) =>
  `\u001B[${code}m${text}\u001B[39m`;
const red = wrap(31);
const green = wrap(32);
const yellow = wrap(33);
const magenta = wrap(35);
const cyan = wrap(36);

function format(type: LogType, args: unknown[], colorizeMessage?: unknown) {
  const logObj = {
    ...LogTypes[type],
    type,
    args,
    tag: "",
    date: new Date(0),
  } as LogObject;
  return new FancyReporter().formatLogObj(logObj, { colorizeMessage });
}

describe("FancyReporter colorizeMessage", () => {
  test.each([undefined, false])("%s leaves the message uncolored", (value) => {
    const output = format("info", ["hello"], value);
    expect(output.endsWith(" hello")).toBe(true);
    expect(output).toBe(format("info", ["hello"]));
  });

  test.each([
    ["info", cyan],
    ["success", green],
    ["ready", green],
    ["fail", red],
    ["start", magenta],
    ["warn", yellow],
    ["error", red],
    ["fatal", red],
  ] as const)("true colors %s messages with the type color", (type, color) => {
    const plain = format(type, ["hello"]);
    expect(format(type, ["hello"], true)).toBe(
      plain.replace("hello", color("hello")),
    );
  });

  test("an array colors only the listed types", () => {
    const types: LogType[] = ["success", "warn"];
    expect(format("success", ["hello"], types)).toContain(green("hello"));
    expect(format("warn", ["hello"], types)).toContain(yellow("hello"));
  });

  test("an array leaves unlisted types unchanged", () => {
    expect(format("info", ["hello"], ["success"])).toBe(
      format("info", ["hello"]),
    );
    expect(format("info", ["hello"], [])).toBe(format("info", ["hello"]));
  });

  test.each(["log", "debug", "trace", "box"] as const)(
    "%s has no color of its own and is never colored",
    (type) => {
      // Same call site for every variant, because trace prints its own stack
      const [plain, enabled, listed] = [undefined, true, [type]].map((value) =>
        format(type, ["hello"], value),
      );
      expect(enabled).toBe(plain);
      expect(listed).toBe(plain);
    },
  );

  test("colors every line of a multi-line message", () => {
    const output = format("success", ["one\ntwo\nthree"], true);
    expect(output).toContain(green("one"));
    expect(output).toContain(green("\ntwo\nthree"));
  });

  test("colors only the first line when an argument is an Error", () => {
    const error = new Error("boom");
    const plain = format("error", ["Failed:", error]);
    expect(plain).toContain("fancy.test.ts");
    expect(format("error", ["Failed:", error], true)).toBe(
      plain.replace("Failed: boom", red("Failed: boom")),
    );
  });

  test("resumes the type color after highlighted backticks", () => {
    const output = format("success", ["run `build` now"], true);
    expect(output).toContain(
      "\u001B[32mrun \u001B[36mbuild\u001B[32m now\u001B[39m",
    );
  });
});
