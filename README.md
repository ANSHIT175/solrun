# SOLRUN

**Team dunecode · Anshit Pandey · Dunesday 2026 · Track 2, Arrakis Pulse**

A spice crew can mine for five more minutes and collect another 12 kg. Can it still get home with enough water before sandworm activity closes the crossing? SOLRUN searches departure times and routes together. It explains a blocked departure and shows what a verified refill would change.

This is a fictional decision simulator. The terrain, water transfers, tremors, travel times, gate limits, extraction rates and results are synthetic. It has no live data feeds or control of physical equipment.

![SOLRUN showing the Echo Pass departure, route alternatives and water remaining](preview.jpg)

## Run the app

Open the top-level `index.html` directly in a modern browser. It includes the map, model, scripts and styles. No installation, API key or database is needed.

## Deploy on Vercel

1. Extract the archive. Add its contents to a GitHub repository so `index.html` and `vercel.json` appear at the top level. Include the `source` folder for the readable implementation and reproducible experiments.
2. Import the repository at [vercel.com/new](https://vercel.com/new). Keep the root directory at `./`. The included config selects **Other**, skips installation and build commands, and serves the project root.
3. Deploy. In the published app, test **Mine 5 min more** and then **Add 4 L**. The route should change to North Ridge with 48 kg and 10 L remaining.

## Edit and rebuild

Use the files in `source/dist/` for development. Run `python -m http.server 8000 --directory source/dist` and open <http://localhost:8000>. To update the hosted page after editing, run `python source/lab/bundle.py` from the repository root. Commit the regenerated `index.html` with your source changes. Python is only needed for this local rebuild or model training.

## A 90-second demonstration

| Time | Action | Point to make |
| --- | --- | --- |
| 0–15 s | Start in **Mission** with **Rising tremors**. | “Would you mine for five more minutes if that adds 12 kg but could close your route home?” At 14:15, Echo Pass gets 36 kg to base at 14:35 with 12 L. |
| 15–30 s | Press **Mine 5 min more** and inspect the routes. | Echo Pass and Salt Flats reach the tremor limit. North Ridge leaves just 6 L, 4 L below reserve. All three fail. |
| 30–45 s | Press **Add 4 L**, then **Replay**. | The accepted transfer allows a 14:20 departure via North Ridge. The crew brings 48 kg to base at 14:50 with exactly 10 L. |
| 45–60 s | Open **Water log**. Try **Repeat receipt** and **Log 4 L in 2 seconds**. | Two flags, zero additional credit. The previous 30 L balance stands. An outlier calls for investigation. |
| 60–75 s | Open **Trials** and choose seed 2026. | The forecast with a margin returns 90 times compared with 59 using the current reading and 86 using a forecast alone. These are simulated mission counts. |
| 75–90 s | Inspect **Mission 57**. Tap 14:15 and 14:30 on the graph. | “The shock happened before departure. We forecast 64.25 at the gate and the simulation reached 94.47. Our next test is to update the plan before dispatch.” |

For a new scenario, open **Conditions**. Change the water, reserve, margin or past tremors. **Use best plan** returns to the preferred departure. **Reset mission** restores the original inputs and clears temporary receipts. Try **Emergency hold** to see what happens when no route is feasible. Data lives in memory until reload. The seeded trials are independent of the current mission.

## Decision logic

A tick is five minutes. Mission time starts at 14:00. Mining produces 12 kg per tick. Mining and travel both cost 2 L per tick. The default tank holds 26 L with a required 10 L reserve. Every route has one checkpoint.

| Route | Time to checkpoint | Total travel time | Tremor exposure factor |
| --- | ---: | ---: | ---: |
| Echo Pass | 10 min | 20 min | 1.00 |
| Salt Flats | 15 min | 25 min | 0.90 |
| North Ridge | 15 min | 30 min | 0.46 |

1. **Water.** Only accepted simulated deliveries increase the tank. The receipt check blocks duplicate credits. A 48-tree Isolation Forest uses volume, pumping time and flow rate to flag anomalous transfers. Python trained the model on 1,500 generated transfers. The browser evaluates the exported trees. The threshold is about 0.6238, chosen with a 2.5% training contamination setting. It is a tuning choice, not a measured fraud rate. A flag is a review signal. The in-memory log is a prototype, with no identity verification or persistent audit trail.
2. **Forecast.** Take the median of the ten pairwise slopes from five tremor readings. Take the median residual for the intercept, with time zero at the most recent reading. This joint-intercept Theil–Sen estimate reduces sensitivity to a single odd reading. Multiply the non-negative projection at the crossing time by the route exposure factor. Tremor levels stand in for sandworm activity. This is a score in simulated units, not a probability.
3. **Plan.** Enumerate seven departure ticks from 0 to 6 and three routes. For each pair, calculate the checkpoint time, return time and water balance. Accept only if projected tremor plus margin is strictly below 70 and remaining water meets the reserve. Choose the greatest payload, then the quickest trip. When none qualify, show Hold. With D departure times and R fixed routes the search examines D × R pairs.
4. **Explain.** The map and route table expose both constraints. The water log feeds the planner immediately. The five-minute control tests a different departure using the same observations. Replay illustrates the proposed journey. It does not consume new sensor samples.

## Repeat the experiment

Run `node source/lab/test.cjs` with Node.js 18 or later. No npm install is required. The checks cover boundary values, 4,640 planner configurations, seven model parity cases, all four scenario seeds, the failure example and CSV consistency. An independent route ranking uses the same forecast and compares all feasible options. This is a software test, separate from forecast evaluation.

Each seed produces 100 synthetic missions. Each mission has five observed readings, water between 22 and 36 L, a 10 L reserve, an upward underlying trend, noise, drift and occasional abrupt increases. All three strategies share that mission’s conditions and hidden future signal. They can reach different checkpoints at different times. Only the scorer reads the future signal.

| Strategy | Seed 2026 | Seed 2027 | Seed 2028 | Seed 42 |
| --- | ---: | ---: | ---: | ---: |
| Current reading plus 2 | 59 | 50 | 59 | 57 |
| Forecast, no margin | 86 | 81 | 86 | 88 |
| SOLRUN forecast plus 2 | 90 | 84 | 91 | 90 |

Entries count simulated returns out of 100. A return requires a future checkpoint level below 70 and at least 10 L left. A hold or breach delivers zero spice. The water column in the app includes the planned use of failed trips. In the seed 2026 trial, SOLRUN delivered 4,440 kg with 1,726 L planned, compared with 2,892 kg and 1,712 L for the current-reading baseline. No strategy issued a hold in that sample.

**Limitations.** The trend-based generator can favour a trend model. The trial does not evaluate real safety, human behaviour or the water detector. Neither the exposure multipliers nor the two-unit buffer has field calibration. A single fixed plan can miss a sudden change. Additional tests should cover falling and flat trends, sensor dropouts, false alarms, multiple checkpoints and replanning as new readings arrive. A training pilot would measure missed hazards and time to decision before any operational use.

The Trials tab exports three rows per mission. The CSV stores five past readings and nine hidden future values separated by vertical bars. Each row includes the chosen route, checkpoint time and reading, water use, status and delivered cargo. Regenerate the included CSV with `node source/lab/test.cjs --export`.

## Check the 400-mission comparison

Run `node source/lab/replay.cjs` to verify all four exported trial sets, compare decisions and reproduce the separate departure-time check. The expected output is in `source/lab/results.txt`.

Across 400 simulated missions, the latest-reading rule returned 225 times. The trend forecast without a margin returned 341 times. SOLRUN returned 355 times. A separate replay checked a new reading before departure. This would have held 11 of the 45 failed trips and missed 34. No successful trips were held. The browser uses the original single-plan rule.

## Source map

| Path | Contents |
| --- | --- |
| index.html | Standalone release for static hosting, generated from source/dist |
| vercel.json | Static deployment settings |
| source/lab/replay.cjs and source/lab/trials-*.csv | Four sets of 100 missions with three policies per mission |
| source/dist/index.html and source/dist/style.css | Responsive layout, local imagery, keyboard controls and field guide |
| source/dist/app.js | SVG map and replay, interactive controls, trial inspector and CSV export |
| source/dist/engine.js | Theil–Sen fit, route feasibility, receipt scoring and seeded simulator |
| source/dist/forest.js | Fitted decision trees and model threshold |
| source/dist/assets/basin.jpg | Original AI-generated fictional terrain for this project |
| source/lab/train.py and source/lab/requirements.txt | Reproducible training and export with NumPy and scikit-learn |
| source/lab/model_check.json | Seven reference scores from Python |
| source/lab/test.cjs and source/lab/trials-2026.csv | Repeatable checks and the 300-row benchmark |
| source/lab/bundle.py | Standalone offline HTML packager using the Python standard library |

To retrain, create a Python environment, install `python -m pip install -r source/lab/requirements.txt`, run `python source/lab/train.py`, then rerun `node source/lab/test.cjs`. The trainer rewrites the exported model and reference scores. The app already includes a fitted model. After retraining, rebuild the release with `python source/lab/bundle.py` and commit the updated root `index.html`.

## References

- [Dunesday problem statements and guidelines, Protégé, IGDTUW](https://d8it4huxumps7.cloudfront.net/uploads/submissions_case/6b2786ff97d7f_dunesday_tracks_guidelines.docx) for the Arrakis Pulse brief.
- [SciPy, theilslopes](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.theilslopes.html) for the median-slope and joint-intercept definitions. The browser implements the fit in JavaScript.
- [scikit-learn, IsolationForest](https://scikit-learn.org/stable/modules/generated/sklearn.ensemble.IsolationForest.html) for the offline anomaly model.
- [Shortest-path algorithms for time-dependent networks](https://cris.technion.ac.il/en/publications/shortest-path-algorithms-for-time-dependent-networks/) for background on time-dependent routing. SOLRUN uses exhaustive evaluation on a small fixed route set.
- [NIOSH publication 2023-125](https://www.cdc.gov/niosh/publications/numbered/2023-125.html) for scenario-based mine training as a possible use case. No affiliation or field validation is implied.
