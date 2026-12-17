const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

function loadCalculator() {
    const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
    const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((match) => match[1]);
    const source = scripts.find((script) => script.includes("function hourlytoMonthly"));
    assert.ok(source, "calculator script should be present in index.html");

    const listeners = { document: [], inputs: {} };

    function makeInput(id, min, max) {
        const input = {
            id,
            value: "",
            min,
            max,
            validity: { badInput: false, rangeUnderflow: false, rangeOverflow: false },
            attrs: {},
            setAttribute(name, value) {
                this.attrs[name] = value;
            },
            removeAttribute(name) {
                delete this.attrs[name];
            },
            addEventListener(type, handler) {
                listeners.inputs[id] = listeners.inputs[id] || {};
                listeners.inputs[id][type] = handler;
            }
        };
        return input;
    }

    function makeResult(id, dollar) {
        const result = {
            id,
            style: {},
            previousElementSibling: dollar,
            attrs: {},
            text: "",
            setAttribute(name, value) {
                this.attrs[name] = value;
            },
            removeAttribute(name) {
                delete this.attrs[name];
            }
        };
        Object.defineProperty(result, "textContent", {
            get() {
                return this.text;
            },
            set(value) {
                this.text = String(value);
            }
        });
        Object.defineProperty(result, "innerHTML", {
            get() {
                return this.text;
            },
            set(value) {
                this.text = String(value);
            }
        });
        return result;
    }

    function makeDollar() {
        return {
            hidden: false,
            style: {},
            classList: {
                contains(name) {
                    return name === "dollah";
                }
            }
        };
    }

    const dollars = { result1: makeDollar(), result2: makeDollar() };
    const elements = {
        hourly: makeInput("hourly", "0", "1000"),
        monthly: makeInput("monthly", "0", "100000"),
        result1: makeResult("result1", dollars.result1),
        result2: makeResult("result2", dollars.result2)
    };

    const context = {
        document: {
            getElementById(id) {
                return elements[id] || null;
            },
            addEventListener(type, handler) {
                listeners.document.push({ type, handler });
            }
        }
    };
    context.window = context;
    vm.createContext(context);
    vm.runInContext(source, context);

    return {
        elements,
        dollars,
        listeners,
        hourlytoMonthly: context.hourlytoMonthly,
        monthlytoHourly: context.monthlytoHourly,
        formatAmount: context.formatAmount,
        ready() {
            for (const listener of listeners.document) {
                if (listener.type === "DOMContentLoaded") {
                    listener.handler();
                }
            }
        }
    };
}

function textOf(page, id) {
    return page.elements[id].textContent;
}

test("converts ordinary hourly and monthly amounts at 730 hours", () => {
    const page = loadCalculator();
    page.elements.hourly.value = "0.05";
    page.hourlytoMonthly();
    assert.equal(textOf(page, "result1"), "36.50");

    page.elements.hourly.value = "1";
    page.hourlytoMonthly();
    assert.equal(textOf(page, "result1"), "730.00");

    page.elements.hourly.value = "1000";
    page.hourlytoMonthly();
    assert.equal(textOf(page, "result1"), "730,000.00");

    page.elements.hourly.value = "  2  ";
    page.hourlytoMonthly();
    assert.equal(textOf(page, "result1"), "1,460.00");

    page.elements.monthly.value = "35";
    page.monthlytoHourly();
    assert.equal(textOf(page, "result2"), "0.05");

    page.elements.monthly.value = "730";
    page.monthlytoHourly();
    assert.equal(textOf(page, "result2"), "1.00");

    page.elements.monthly.value = "100000";
    page.monthlytoHourly();
    assert.equal(textOf(page, "result2"), "136.99");
});

test("zero is a real cost and negative zero is not shown as negative", () => {
    const page = loadCalculator();
    page.elements.hourly.value = "0";
    page.hourlytoMonthly();
    assert.equal(textOf(page, "result1"), "0.00");
    assert.equal(page.elements.hourly.attrs["aria-invalid"], undefined);

    page.elements.hourly.value = "-0";
    page.hourlytoMonthly();
    assert.equal(textOf(page, "result1"), "0.00");

    page.elements.monthly.value = "0";
    page.monthlytoHourly();
    assert.equal(textOf(page, "result2"), "0.00");
});

test("sub-cent amounts stay visible instead of rounding to zero", () => {
    const page = loadCalculator();
    page.elements.hourly.value = "0.000001";
    page.hourlytoMonthly();
    assert.equal(textOf(page, "result1"), "0.00073");
    assert.notEqual(textOf(page, "result1"), "0.00");

    page.elements.monthly.value = "1";
    page.monthlytoHourly();
    assert.equal(textOf(page, "result2"), "0.0014");
    assert.notEqual(textOf(page, "result2"), "0.00");
});

test("empty, non-numeric, negative, and out-of-range input is rejected", () => {
    const page = loadCalculator();

    page.elements.hourly.value = "";
    page.hourlytoMonthly();
    assert.equal(textOf(page, "result1"), "Enter an amount.");
    assert.equal(page.elements.hourly.attrs["aria-invalid"], "true");
    assert.equal(page.elements.hourly.attrs["aria-describedby"], "result1");
    assert.equal(page.elements.result1.attrs.role, "alert");
    assert.equal(page.elements.result1.style.color, "#a40e26");
    assert.equal(page.dollars.result1.hidden, true);
    assert.equal(page.dollars.result1.style.display, "none");

    page.elements.hourly.value = "   ";
    page.hourlytoMonthly();
    assert.equal(textOf(page, "result1"), "Enter an amount.");

    page.elements.hourly.value = "abc";
    page.hourlytoMonthly();
    assert.equal(textOf(page, "result1"), "Enter a valid number.");

    page.elements.hourly.value = "";
    page.elements.hourly.validity.badInput = true;
    page.hourlytoMonthly();
    assert.equal(textOf(page, "result1"), "Enter a valid number.");
    page.elements.hourly.validity.badInput = false;

    page.elements.hourly.value = "-4";
    page.hourlytoMonthly();
    assert.equal(textOf(page, "result1"), "Enter a non-negative amount.");

    page.elements.hourly.value = "1000.01";
    page.hourlytoMonthly();
    assert.equal(textOf(page, "result1"), "Enter at most 1,000.00.");

    page.elements.hourly.value = "1e309";
    page.hourlytoMonthly();
    assert.equal(textOf(page, "result1"), "Enter a valid number.");

    page.elements.monthly.value = "-0.01";
    page.monthlytoHourly();
    assert.equal(textOf(page, "result2"), "Enter a non-negative amount.");

    page.elements.monthly.value = "100000.01";
    page.monthlytoHourly();
    assert.equal(textOf(page, "result2"), "Enter at most 100,000.00.");
});

test("a valid calculation clears an earlier error", () => {
    const page = loadCalculator();
    page.elements.monthly.value = "";
    page.monthlytoHourly();
    assert.equal(page.dollars.result2.hidden, true);

    page.elements.monthly.value = "730";
    page.monthlytoHourly();
    assert.equal(textOf(page, "result2"), "1.00");
    assert.equal(page.elements.monthly.attrs["aria-invalid"], undefined);
    assert.equal(page.elements.monthly.attrs["aria-describedby"], undefined);
    assert.equal(page.elements.result2.attrs.role, "status");
    assert.equal(page.elements.result2.style.color, "");
    assert.equal(page.dollars.result2.hidden, false);
    assert.equal(page.dollars.result2.style.display, "");
});

test("Enter calculates and editing the field clears a stale result", () => {
    const page = loadCalculator();
    page.ready();

    page.elements.hourly.value = "3";
    let prevented = false;
    page.listeners.inputs.hourly.keydown({
        key: "Enter",
        preventDefault() {
            prevented = true;
        }
    });
    assert.equal(prevented, true);
    assert.equal(textOf(page, "result1"), "2,190.00");

    page.elements.hourly.value = "4";
    page.listeners.inputs.hourly.input();
    assert.equal(textOf(page, "result1"), "");
    assert.equal(page.elements.result1.attrs.role, undefined);
    assert.equal(page.dollars.result1.hidden, false);
    assert.equal(page.dollars.result1.style.display, "");

    page.listeners.inputs.hourly.keydown({
        key: "a",
        preventDefault() {
            throw new Error("non-Enter keys should not be cancelled");
        }
    });
    assert.equal(textOf(page, "result1"), "");
});

test("formatAmount keeps normal currency at two decimals and tiny values readable", () => {
    const page = loadCalculator();
    assert.equal(page.formatAmount(0), "0.00");
    assert.equal(page.formatAmount(-0), "0.00");
    assert.equal(page.formatAmount(36.5), "36.50");
    assert.equal(page.formatAmount(1460), "1,460.00");
    assert.equal(page.formatAmount(1 / 730), "0.0014");
    assert.equal(page.formatAmount(1e-12), "1.00e-12");
});
