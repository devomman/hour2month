const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

function loadPage() {
    const htmlPath = path.join(__dirname, "..", "index.html");
    const html = fs.readFileSync(htmlPath, "utf8");
    const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((match) => match[1]);
    const source = scripts.find((script) => script.includes("function hourlytoMonthly"));
    assert.ok(source, "index.html should include hourlytoMonthly");

    function makeResult(id) {
        const result = {
            id,
            style: {},
            previousElementSibling: null,
            text: "",
            setAttribute() {},
            removeAttribute() {}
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

    function makeInput(id, min, max) {
        return {
            id,
            value: "",
            min,
            max,
            validity: { badInput: false, rangeUnderflow: false, rangeOverflow: false },
            style: {},
            setAttribute() {},
            removeAttribute() {},
            addEventListener() {}
        };
    }

    const elements = {
        hourly: makeInput("hourly", "0", "1000"),
        monthly: makeInput("monthly", "0", "100000"),
        result1: makeResult("result1"),
        result2: makeResult("result2")
    };

    const context = {
        document: {
            getElementById(id) {
                return elements[id] || null;
            },
            addEventListener() {}
        }
    };
    context.window = context;
    vm.createContext(context);
    vm.runInContext(source, context);

    return { html, elements, hourlytoMonthly: context.hourlytoMonthly, monthlytoHourly: context.monthlytoHourly };
}

test("hourly cost times 730 hours is the monthly cost", () => {
    const page = loadPage();
    const cases = [
        ["0", "0.00"],
        ["0.05", "36.50"],
        ["0.5", "365.00"],
        ["1", "730.00"],
        ["2", "1,460.00"],
        ["  2  ", "1,460.00"],
        ["+2", "1,460.00"],
        ["10", "7,300.00"],
        ["1000", "730,000.00"]
    ];

    for (const [input, expected] of cases) {
        page.elements.hourly.value = input;
        page.hourlytoMonthly();
        assert.equal(page.elements.result1.textContent, expected, `hourly ${input}`);
    }
});

test("monthly cost divided by 730 hours is the hourly cost", () => {
    const page = loadPage();
    const cases = [
        ["0", "0.00"],
        ["35", "0.05"],
        ["730", "1.00"],
        ["1460", "2.00"],
        ["100000", "136.99"]
    ];

    for (const [input, expected] of cases) {
        page.elements.monthly.value = input;
        page.monthlytoHourly();
        assert.equal(page.elements.result2.textContent, expected, `monthly ${input}`);
    }
});

test("the page exposes both calculators and their limits", () => {
    const page = loadPage();
    assert.match(page.html, /<title>Hourly 2 Monthly Cost Calculator<\/title>/);
    assert.match(page.html, /id="hourly"/);
    assert.match(page.html, /id="monthly"/);
    assert.match(page.html, /id="result1"/);
    assert.match(page.html, /id="result2"/);
    assert.match(page.html, /min="0"/);
    assert.match(page.html, /max="1000"/);
    assert.match(page.html, /max="100000"/);
    assert.match(page.html, /hourlytoMonthly\(/);
    assert.match(page.html, /monthlytoHourly\(/);
});
