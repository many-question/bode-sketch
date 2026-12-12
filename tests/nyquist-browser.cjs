/* Run: node tests/nyquist-browser.cjs (requires Playwright and Chromium).
 * Set CHROMIUM_PATH to use an existing Chromium rather than Playwright's browser.
 */
const assert = require("node:assert/strict");
const { resolve } = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright");

async function main() {
    const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
    try {
        const page = await browser.newPage();
        // The app's only CDN dependency is styling; the test needs no network.
        await page.route("https://cdn.tailwindcss.com/**", (route) => route.abort());
        page.on("dialog", async (dialog) => {
            console.error(dialog.message());
            await dialog.dismiss();
        });
        await page.goto(pathToFileURL(resolve(__dirname, "../index.html")).href);
        await page.locator("#langToggle").dispatchEvent("click");
        const plot = page.locator("#nyquistPlot");
        async function check(gain, poles, verdict, count, zeros = []) {
            const yaml = (name, entries) => entries.length
                ? name + ":\n" + entries.map(([re, im = 0]) => "  - re: " + re + "\n    im: " + im).join("\n") + "\n"
                : name + ": []\n";
            await page.locator("#importTfFile").setInputFiles({
                name: "transfer.yaml",
                mimeType: "application/x-yaml",
                buffer: Buffer.from("gain: " + gain + "\n" + yaml("zeros", zeros) + yaml("poles", poles))
            });
            await plot.getByText(verdict, { exact: true }).waitFor({ state: "attached", timeout: 2500 });
            const labels = await plot.locator("text").allTextContents();
            assert.equal(labels.find((label) => label.startsWith("N=")), count, "gain " + gain);
        }

        // Characteristic polynomial s^3 + 3s^2 + 2s + K: the Routh column
        // is 1, 3, (6-K)/3, K; at K=6 the roots include ±j√2.
        const cubic = [[0], [-1], [-2]];
        await check(5.999, cubic, "CL Stable", "N=0  P=0  Z=0");
        await check(6.001, cubic, "CL Unstable", "N=2  P=0  Z=2");
        await check(5.999999, cubic, "CL Stable", "N=0  P=0  Z=0");
        await check(6.000001, cubic, "CL Unstable", "N=2  P=0  Z=2");
        await check(6, cubic, "On/near Nyquist critical point");
        await check(6.005, cubic, "CL Unstable", "N=2  P=0  Z=2");

        // L=K/(s+1): the closed-loop pole is -(1+K), including DC.
        await check(-0.999, [[-1]], "CL Stable", "N=0  P=0  Z=0");
        await check(-1.001, [[-1]], "CL Unstable", "N=1  P=0  Z=1");
        await check(-1, [[-1]], "On/near Nyquist critical point");
        // L=2/(s-1) stabilizes the one open-loop RHP pole.
        await check(2, [[1]], "CL Stable", "N=-1  P=1  Z=0");
        // L=1/(s^2+1) has nonzero axis poles; the closed-loop pair is ±j√2.
        await check(1, [[0, 1]], "On/near Nyquist critical point");
        // With opposite feedback gain there is a closed-loop RHP pole.
        await check(-2, [[0, 1]], "CL Unstable", "N=1  P=0  Z=1");
        // The pre-existing warning for improper transfer functions remains.
        await check(1, [], "Criterion unreliable", undefined, [[-1]]);
        console.log("13 Nyquist browser cases passed");
    } finally {
        await browser.close();
    }
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
