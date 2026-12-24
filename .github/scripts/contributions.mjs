// Draws the last year of contributions as a flat calendar.
// Colours follow the quartiles of the active days, so one very busy day
// does not make every other day look pale. No dependencies.
import { mkdir, writeFile } from "node:fs/promises";

const user = process.env.GITHUB_REPOSITORY_OWNER;
const query = `query($login: String!) {
  user(login: $login) {
    contributionsCollection {
      contributionCalendar {
        weeks { contributionDays { date weekday contributionCount } }
      }
    }
  }
}`;

const response = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: {
    authorization: `bearer ${process.env.GITHUB_TOKEN}`,
    "content-type": "application/json",
  },
  body: JSON.stringify({ query, variables: { login: user } }),
});
const { data, errors } = await response.json();
if (!data?.user) throw new Error(`GitHub API ${response.status}: ${JSON.stringify(errors)}`);

const { weeks } = data.user.contributionsCollection.contributionCalendar;
const active = weeks
  .flatMap((week) => week.contributionDays.map((day) => day.contributionCount))
  .filter(Boolean)
  .sort((a, b) => a - b);
const quartiles = [1, 2, 3].map((q) => active[Math.floor((active.length * q) / 4)]);
const level = (count) => (count ? 1 + quartiles.filter((q) => count > q).length : 0);

const step = 21;
const cell = 17;
const left = 2;
const top = 32;
const width = left * 2 + weeks.length * step - (step - cell);
const height = top + 7 * step + 30;
const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function draw({ text, levels }) {
  const square = (x, y, n, title = "") =>
    `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3.5" fill="${levels[n]}">${title}</rect>`;
  const label = (x, y, value, anchor = "start") =>
    `<text x="${x}" y="${y}" fill="${text}" font-size="16" text-anchor="${anchor}" font-family="-apple-system, 'Segoe UI', Helvetica, Arial, sans-serif">${value}</text>`;

  const parts = [];
  weeks.forEach(({ contributionDays: days }, w) => {
    const x = left + w * step;
    const [, month, date] = days[0].date.split("-").map(Number);
    if (date <= 7 && w < weeks.length - 1) parts.push(label(x, 18, months[month - 1]));
    for (const day of days) {
      const title = `<title>${day.date}: ${day.contributionCount}</title>`;
      parts.push(square(x, top + day.weekday * step, level(day.contributionCount), title));
    }
  });

  const legendY = top + 7 * step + 9;
  const legendX = width - left - 40 - 5 * step - 4;
  parts.push(label(legendX - 6, legendY + 14, "Less", "end"));
  for (let n = 0; n < 5; n++) parts.push(square(legendX + n * step, legendY, n));
  parts.push(label(legendX + 5 * step + 2, legendY + 14, "More"));

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="Contributions in the last year">\n${parts.join("\n")}\n</svg>\n`;
}

await mkdir("assets", { recursive: true });
await writeFile(
  "assets/contributions-light.svg",
  draw({ text: "#59636e", levels: ["#eff2f5", "#aceebb", "#4ac26b", "#2da44e", "#116329"] }),
);
await writeFile(
  "assets/contributions-dark.svg",
  draw({ text: "#9198a1", levels: ["#1c2129", "#0f4c26", "#1a7a3b", "#2eb350", "#7ee79a"] }),
);
