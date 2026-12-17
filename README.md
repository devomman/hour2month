# Hourly 2 Monthly Cost Calculator

A single-page calculator that converts a dollar cost per hour into a monthly cost, and a monthly cost back into an hourly cost.

## How the conversion works

A month is treated as **730 hours**:

`365 days × 24 hours ÷ 12 months = 730 hours`

That is the average month length used by many hosting and cloud price calculators.

- Monthly cost = hourly cost × 730
- Hourly cost = monthly cost ÷ 730

Results are shown in US dollars, with thousands separators. Ordinary amounts are rounded to the cent, so converting a rounded result back the other way can differ by about a cent. For example, $35 per month is $0.0479 per hour and displays as $0.05; converting $0.05 back is $36.50 per month.

| You enter | You get |
| --- | --- |
| $0.05 per hour | $36.50 per month |
| $1.00 per hour | $730.00 per month |
| $2.00 per hour | $1,460.00 per month |
| $35.00 per month | $0.05 per hour |
| $730.00 per month | $1.00 per hour |

The hourly field accepts 0 through 1,000, in steps of 0.000001. The monthly field accepts 0 through 100,000, in steps of 0.01.

## Run it locally

The page has no build step and no dependencies. From this directory, either open `index.html` in a browser or serve the folder:

```bash
python3 -m http.server 8080
```

Then open http://localhost:8080.

## Tests

Calculation coverage uses Node's built-in test runner. Node 20 or newer is required.

```bash
node --test
```

`npm test` runs the same command. GitHub Actions runs it on every push and pull request.
